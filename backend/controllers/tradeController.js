const { pool } = require('../config/postgres');
const { ensurePostgresUserId } = require('../services/userLinkService');
const { getCache, setCache, deleteCache } = require('../services/responseCache');

const normalizeTradeInput = (body = {}) => {
    const rawSymbol = body.stockSymbol ?? body.symbol;
    const normalizedSymbol = (rawSymbol || '').trim().toUpperCase();
    const qty = Number(body.quantity);

    return { normalizedSymbol, qty };
};

const buildOrderResponse = (row) => ({
    _id: row.id,
    transactionType: row.type,
    stockSymbol: row.stock_symbol,
    quantity: row.quantity,
    price: Number(row.price),
    totalAmount: Number(row.total_amount),
    createdAt: row.created_at,
});

// @desc    Buy Stock
// @route   POST /api/trade/buy
const buyStock = async (req, res) => {
    const { normalizedSymbol, qty } = normalizeTradeInput(req.body);
    const client = await pool.connect();

    try {
        if (!normalizedSymbol || !Number.isFinite(qty) || qty <= 0) {
            return res.status(400).json({ message: 'Invalid stock symbol or quantity' });
        }

        await client.query('BEGIN');

        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        const priceResult = await client.query(
            `SELECT price
             FROM stock_cache
             WHERE symbol = $1`,
            [normalizedSymbol]
        );

        if (priceResult.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(503).json({ message: 'Price unavailable. Refresh quote and try again.' });
        }

        const currentPrice = Number(priceResult.rows[0].price);
        const totalCost = Number((currentPrice * qty).toFixed(4));

        const balanceResult = await client.query(
            `SELECT wallet_balance
             FROM users
             WHERE clerk_user_id = $1
             FOR UPDATE`,
            [userId]
        );

        if (balanceResult.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'User not found' });
        }

        const currentBalance = Number(balanceResult.rows[0].wallet_balance);
        if (currentBalance < totalCost) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: `Insufficient funds. Cost: ${totalCost.toFixed(2)}, Balance: ${currentBalance.toFixed(2)}` });
        }

        const orderResult = await client.query(
            `INSERT INTO orders (user_id, type, stock_symbol, quantity, price, total_amount)
             VALUES ($1, 'BUY', $2, $3, $4, $5)
             RETURNING id, type, stock_symbol, quantity, price, total_amount, created_at`,
            [userId, normalizedSymbol, qty, currentPrice, totalCost]
        );

        await client.query(
            `INSERT INTO portfolios (user_id, stock_symbol, quantity, avg_buy_price)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (user_id, stock_symbol)
             DO UPDATE SET
               avg_buy_price = ((portfolios.quantity * portfolios.avg_buy_price) + (EXCLUDED.quantity * EXCLUDED.avg_buy_price))
                               / (portfolios.quantity + EXCLUDED.quantity),
               quantity = portfolios.quantity + EXCLUDED.quantity,
               updated_at = NOW()`,
            [userId, normalizedSymbol, qty, currentPrice]
        );

        const updatedUserResult = await client.query(
            `UPDATE users
             SET wallet_balance = wallet_balance - $2,
                 updated_at = NOW()
             WHERE clerk_user_id = $1
             RETURNING wallet_balance`,
            [userId, totalCost]
        );

        await client.query('COMMIT');

        deleteCache(`trade:portfolio:${userId}`);
        deleteCache(`trade:history:${userId}`);

        res.status(200).json({ 
            message: `Bought ${qty} shares of ${normalizedSymbol}`,
            order: buildOrderResponse(orderResult.rows[0]),
            newBalance: Number(updatedUserResult.rows[0].wallet_balance)
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Buy Error:', error.message);
        res.status(500).json({ message: "Server Error during purchase" });
    } finally {
        client.release();
    }
};

// @desc    Sell Stock
// @route   POST /api/trade/sell
const sellStock = async (req, res) => {
    const { normalizedSymbol, qty } = normalizeTradeInput(req.body);
    const client = await pool.connect();

    try {
        if (!normalizedSymbol || !Number.isFinite(qty) || qty <= 0) {
            return res.status(400).json({ message: 'Invalid stock symbol or quantity' });
        }

        await client.query('BEGIN');

        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        const priceResult = await client.query(
            `SELECT price
             FROM stock_cache
             WHERE symbol = $1`,
            [normalizedSymbol]
        );

        if (priceResult.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(503).json({ message: 'Price unavailable. Refresh quote and try again.' });
        }

        const currentPrice = Number(priceResult.rows[0].price);
        const totalValue = Number((currentPrice * qty).toFixed(4));

        const portfolioResult = await client.query(
            `SELECT id, quantity
             FROM portfolios
             WHERE user_id = $1 AND stock_symbol = $2
             FOR UPDATE`,
            [userId, normalizedSymbol]
        );

        if (portfolioResult.rowCount === 0 || Number(portfolioResult.rows[0].quantity) < qty) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Not enough shares to sell' });
        }

        const orderResult = await client.query(
            `INSERT INTO orders (user_id, type, stock_symbol, quantity, price, total_amount)
             VALUES ($1, 'SELL', $2, $3, $4, $5)
             RETURNING id, type, stock_symbol, quantity, price, total_amount, created_at`,
            [userId, normalizedSymbol, qty, currentPrice, totalValue]
        );

        const remainingQty = Number(portfolioResult.rows[0].quantity) - qty;

        if (remainingQty === 0) {
            await client.query('DELETE FROM portfolios WHERE id = $1', [portfolioResult.rows[0].id]);
        } else {
            await client.query(
                `UPDATE portfolios
                 SET quantity = $2,
                     updated_at = NOW()
                 WHERE id = $1`,
                [portfolioResult.rows[0].id, remainingQty]
            );
        }

        const updatedUserResult = await client.query(
            `UPDATE users
             SET wallet_balance = wallet_balance + $2,
                 updated_at = NOW()
             WHERE clerk_user_id = $1
             RETURNING wallet_balance`,
            [userId, totalValue]
        );

        await client.query('COMMIT');

        deleteCache(`trade:portfolio:${userId}`);
        deleteCache(`trade:history:${userId}`);

        res.status(200).json({ 
            message: `Sold ${qty} shares of ${normalizedSymbol}`,
            order: buildOrderResponse(orderResult.rows[0]), 
            newBalance: Number(updatedUserResult.rows[0].wallet_balance)
        });

    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ message: error.message });
    } finally {
        client.release();
    }
};

// @desc    Get User Portfolio
// @route   GET /api/trade/portfolio
const getPortfolio = async (req, res) => {
    const client = await pool.connect();
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        const cacheKey = `trade:portfolio:${userId}`;
        const cached = getCache(cacheKey);
        if (cached) {
            return res.status(200).json(cached);
        }

        const result = await client.query(
            `SELECT stock_symbol AS "stockSymbol",
                    quantity,
                    avg_buy_price AS "averagePrice"
             FROM portfolios
             WHERE user_id = $1
             ORDER BY stock_symbol`,
            [userId]
        );

        const portfolio = result.rows.map((row) => ({
            ...row,
            averagePrice: Number(row.averagePrice),
        }));

        setCache(cacheKey, portfolio, 15000);
        res.status(200).json(portfolio);
    } catch (error) {
        res.status(500).json({ message: error.message });
    } finally {
        client.release();
    }
};

// ... keep buyStock, sellStock, and getPortfolio exactly as they are ...

// @desc    Reset Account (Delete all data & Reset Wallet)
// @route   DELETE /api/trade/reset
const resetAccount = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        await client.query('DELETE FROM orders WHERE user_id = $1', [userId]);
        await client.query('DELETE FROM portfolios WHERE user_id = $1', [userId]);
        await client.query(
            `UPDATE users
             SET wallet_balance = 50000,
                 updated_at = NOW()
             WHERE clerk_user_id = $1`,
            [userId]
        );

        await client.query('COMMIT');

        deleteCache(`trade:portfolio:${userId}`);
        deleteCache(`trade:history:${userId}`);

        res.status(200).json({ message: 'Account Reset Successfully', newBalance: 50000 });
    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ message: error.message });
    } finally {
        client.release();
    }
};
// ... existing imports and functions ...

// @desc    Get Transaction History
// @route   GET /api/trade/history
// @access  Private
const getTransactions = async (req, res) => {
    const client = await pool.connect();
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        const cacheKey = `trade:history:${userId}`;
        const cached = getCache(cacheKey);
        if (cached) {
            return res.status(200).json(cached);
        }

        const result = await client.query(
            `SELECT id AS "_id",
                    type AS "transactionType",
                    COALESCE(stock_symbol, '-') AS "stockSymbol",
                    COALESCE(quantity, 0) AS quantity,
                    COALESCE(price, 0) AS price,
                    total_amount AS "totalAmount",
                    created_at AS "createdAt"
             FROM orders
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        const orders = result.rows.map((row) => ({
            ...row,
            price: Number(row.price),
            totalAmount: Number(row.totalAmount),
        }));

        setCache(cacheKey, orders, 15000);
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch history" });
    } finally {
        client.release();
    }
};

// Update module.exports at the very bottom
module.exports = { 
    buyStock, 
    sellStock, 
    getPortfolio, 
    resetAccount, 
    getTransactions // <--- Add this new one
};
