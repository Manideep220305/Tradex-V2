const { pool } = require('../config/postgres');
const { ensurePostgresUserId } = require('../services/userLinkService');

// @desc    Mock Payment Success
// @route   POST /api/payment/mock-success
const mockPaymentSuccess = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = await ensurePostgresUserId(client, req);
    if (!userId) {
      return res.status(400).json({ message: 'User is not linked in Postgres' });
    }

    const result = await client.query(
      `UPDATE users
       SET is_pro = TRUE,
           updated_at = NOW()
       WHERE clerk_user_id = $1
       RETURNING clerk_user_id, name, email, wallet_balance, is_pro`,
      [userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const row = result.rows[0];

    res.status(200).json({
      success: true,
      message: 'Payment Successful! Plan upgraded to Pro.',
      user: {
        _id: row.clerk_user_id,
        name: row.name,
        email: row.email,
        walletBalance: Number(row.wallet_balance),
        isPro: row.is_pro,
        token: req.headers.authorization?.split(' ')[1] || null,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  } finally {
    client.release();
  }
};

module.exports = { mockPaymentSuccess };
