const express = require('express');
const router = express.Router();
const { buyStock, sellStock, getPortfolio, resetAccount , getTransactions } = require('../controllers/tradeController');
const { requireAuth } = require('@clerk/express');
const { validateBody } = require('../middleware/validateRequest');
const { buySellSchema } = require('../validation/schemas');

router.post('/buy', requireAuth(), validateBody(buySellSchema), buyStock);
router.post('/sell', requireAuth(), validateBody(buySellSchema), sellStock);
router.get('/portfolio', requireAuth(), getPortfolio);

// NEW: Reset Route
router.delete('/reset', requireAuth(), resetAccount);

router.get('/history', requireAuth(), getTransactions);

module.exports = router;