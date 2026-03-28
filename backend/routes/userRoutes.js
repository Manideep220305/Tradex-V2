const express = require('express');
const router = express.Router();
const {
    getUserProfile,
    addStockToWatchlist,
    removeFromWatchlist,
    getClerkProfile
} = require('../controllers/userController');
const { requireAuth } = require('@clerk/express');
const { validateBody } = require('../middleware/validateRequest');
const { watchlistSchema } = require('../validation/schemas');

router.get('/profile', requireAuth(), getUserProfile);
router.get('/clerk-profile', requireAuth(), getClerkProfile);

// Watchlist Routes
router.post('/watchlist', requireAuth(), validateBody(watchlistSchema), addStockToWatchlist);
router.delete('/watchlist/:symbol', requireAuth(), removeFromWatchlist);

module.exports = router;