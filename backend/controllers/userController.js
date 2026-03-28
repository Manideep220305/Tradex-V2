const asyncHandler = require('express-async-handler');
const { getAuth } = require('@clerk/express');
const { pool } = require('../config/postgres');
const { ensurePostgresUserId } = require('../services/userLinkService');

// @desc    Get user data
// @route   GET /api/users/profile
const getUserProfile = asyncHandler(async (req, res) => {
    const client = await pool.connect();
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            res.status(400);
            throw new Error('User is not linked in Postgres');
        }

        const result = await client.query(
            `SELECT clerk_user_id, email, name, wallet_balance, is_pro, watchlist
             FROM users
             WHERE clerk_user_id = $1
             LIMIT 1`,
            [userId]
        );

        if (result.rowCount === 0) {
            res.status(404);
            throw new Error('User not found');
        }

        const row = result.rows[0];
        res.json({
            _id: row.clerk_user_id,
            name: row.name,
            email: row.email,
            walletBalance: Number(row.wallet_balance),
            watchlist: Array.isArray(row.watchlist) ? row.watchlist : [],
            isPro: row.is_pro,
        });
    } finally {
        client.release();
    }
});

const normalizeWatchlistEntry = (symbol, name) => {
    const normalizedSymbol = (symbol || '').trim().toUpperCase();
    if (!normalizedSymbol) {
        throw new Error('Stock symbol is required');
    }

    return {
        symbol: normalizedSymbol,
        name: (name || normalizedSymbol).trim() || normalizedSymbol,
    };
};

// @desc    Add stock to watchlist
// @route   POST /api/users/watchlist
const addStockToWatchlist = asyncHandler(async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            res.status(400);
            throw new Error('User is not linked in Postgres');
        }

        const entry = normalizeWatchlistEntry(req.body.symbol, req.body.name);

        await client.query('BEGIN');
        transactionStarted = true;

        const userResult = await client.query(
            `SELECT watchlist
             FROM users
             WHERE clerk_user_id = $1
             FOR UPDATE`,
            [userId]
        );

        if (userResult.rowCount === 0) {
            await client.query('ROLLBACK');
            res.status(404);
            throw new Error('User not found');
        }

        const watchlist = Array.isArray(userResult.rows[0].watchlist) ? userResult.rows[0].watchlist : [];

        const alreadyAdded = watchlist.some(
            (item) => String(item?.symbol || '').toUpperCase() === entry.symbol
        );

        if (alreadyAdded) {
            await client.query('ROLLBACK');
            res.status(400);
            throw new Error('Stock already in watchlist');
        }

        watchlist.push(entry);

        const updatedResult = await client.query(
            `UPDATE users
             SET watchlist = $2::jsonb,
                 updated_at = NOW()
             WHERE clerk_user_id = $1
             RETURNING watchlist`,
            [userId, JSON.stringify(watchlist)]
        );

        await client.query('COMMIT');

        res.status(201).json(updatedResult.rows[0].watchlist || []);
    } catch (error) {
        if (transactionStarted) {
            await client.query('ROLLBACK');
        }
        throw error;
    } finally {
        client.release();
    }
});

// @desc    Remove stock from watchlist
// @route   DELETE /api/users/watchlist/:symbol
const removeFromWatchlist = asyncHandler(async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            res.status(400);
            throw new Error('User is not linked in Postgres');
        }

        const normalizedSymbol = (req.params.symbol || '').trim().toUpperCase();

        await client.query('BEGIN');
        transactionStarted = true;

        const userResult = await client.query(
            `SELECT watchlist
             FROM users
             WHERE clerk_user_id = $1
             FOR UPDATE`,
            [userId]
        );

        if (userResult.rowCount === 0) {
            await client.query('ROLLBACK');
            res.status(404);
            throw new Error('User not found');
        }

        const watchlist = Array.isArray(userResult.rows[0].watchlist) ? userResult.rows[0].watchlist : [];
        const updatedWatchlist = watchlist.filter(
            (item) => String(item?.symbol || '').toUpperCase() !== normalizedSymbol
        );

        await client.query(
            `UPDATE users
             SET watchlist = $2::jsonb,
                 updated_at = NOW()
             WHERE clerk_user_id = $1`,
            [userId, JSON.stringify(updatedWatchlist)]
        );

        await client.query('COMMIT');

        res.json({ message: 'Stock removed' });
    } catch (error) {
        if (transactionStarted) {
            await client.query('ROLLBACK');
        }
        throw error;
    } finally {
        client.release();
    }
});

// @desc    Get Clerk user data from Postgres
// @route   GET /api/users/clerk-profile
const getClerkProfile = asyncHandler(async (req, res) => {
    const clerkUserId = getAuth(req).userId;

    if (!clerkUserId) {
        res.status(401);
        throw new Error('Not authorized with Clerk');
    }

    const result = await pool.query(
        `SELECT clerk_user_id, email, name, wallet_balance, is_pro, is_deleted
         FROM users
         WHERE clerk_user_id = $1
         LIMIT 1`,
        [clerkUserId]
    );

    if (result.rowCount === 0) {
        res.status(404);
        throw new Error('Clerk user not found in Postgres. Ensure webhook sync is configured.');
    }

    const row = result.rows[0];

    res.json({
        clerkUserId: row.clerk_user_id,
        email: row.email,
        name: row.name,
        walletBalance: Number(row.wallet_balance),
        isPro: row.is_pro,
        isDeleted: row.is_deleted,
    });
});

module.exports = {
    getUserProfile,
    addStockToWatchlist,
    removeFromWatchlist,
    getClerkProfile,
};

/*
the order
-input
-check
-logic
-side effect-generate token
-response


get email & password
find user by email
if no user → error
compare password
if match → generate token
return user data

*/
