const { pool } = require('../config/postgres');
const { ensurePostgresUserId } = require('../services/userLinkService');

const parseAmount = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return null;
  }
  return Number(amount.toFixed(2));
};

const runWalletTransaction = async ({ req, amount, type }) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userId = await ensurePostgresUserId(client, req);
    if (!userId) {
      throw new Error('Wallet user not linked in Postgres. Complete Clerk webhook sync first.');
    }

    const balanceResult = await client.query(
      `SELECT wallet_balance
       FROM users
       WHERE clerk_user_id = $1
       FOR UPDATE`,
      [userId]
    );

    if (balanceResult.rowCount === 0) {
      throw new Error('User not found in Postgres');
    }

    const currentBalance = Number(balanceResult.rows[0].wallet_balance);

    if (type === 'WITHDRAWAL' && amount > currentBalance) {
      throw new Error('Insufficient balance');
    }

    const delta = type === 'DEPOSIT' ? amount : -amount;

    const updatedResult = await client.query(
      `UPDATE users
       SET wallet_balance = wallet_balance + $2,
           updated_at = NOW()
       WHERE clerk_user_id = $1
       RETURNING wallet_balance`,
      [userId, delta]
    );

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, type, stock_symbol, quantity, price, total_amount)
       VALUES ($1, $2, NULL, NULL, NULL, $3)
       RETURNING id, user_id, type, total_amount, created_at`,
      [userId, type, amount]
    );

    await client.query('COMMIT');

    return {
      newBalance: Number(updatedResult.rows[0].wallet_balance),
      order: orderResult.rows[0],
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const depositFunds = async (req, res) => {
  const amount = parseAmount(req.body?.amount);

  if (amount === null || amount <= 0) {
    return res.status(400).json({ message: 'Deposit amount must be a positive number' });
  }

  if (amount > 10000) {
    return res.status(400).json({ message: 'Maximum deposit per transaction is $10,000' });
  }

  try {
    const result = await runWalletTransaction({ req, amount, type: 'DEPOSIT' });
    return res.status(200).json({
      message: 'Deposit successful',
      newBalance: result.newBalance,
      order: result.order,
    });
  } catch (error) {
    const status = error.message.includes('Insufficient') || error.message.includes('not linked')
      ? 400
      : error.message.includes('not found')
        ? 404
        : 500;

    return res.status(status).json({ message: error.message || 'Deposit failed' });
  }
};

const withdrawFunds = async (req, res) => {
  const amount = parseAmount(req.body?.amount);

  if (amount === null || amount <= 0) {
    return res.status(400).json({ message: 'Withdrawal amount must be a positive number' });
  }

  try {
    const result = await runWalletTransaction({ req, amount, type: 'WITHDRAWAL' });
    return res.status(200).json({
      message: 'Withdrawal successful',
      newBalance: result.newBalance,
      order: result.order,
    });
  } catch (error) {
    const status = error.message.includes('Insufficient') || error.message.includes('not linked')
      ? 400
      : error.message.includes('not found')
        ? 404
        : 500;

    return res.status(status).json({ message: error.message || 'Withdrawal failed' });
  }
};

module.exports = {
  depositFunds,
  withdrawFunds,
};
