const express = require('express');
const router = express.Router();
const {
	getStockPrice,
	getStockQuote,
	getStockCandle,
	getStockProfile,
	getStockNews,
	getMarketNews,
	getNewsDigest,
	getStockMetrics,
	searchStocks,
	getMarketMovers,
	getEarningsCalendar,
} = require('../controllers/stockController');
const { requireAuth } = require('@clerk/express');

router.get('/search', requireAuth(), searchStocks);
router.get('/movers', requireAuth(), getMarketMovers);
router.get('/earnings', requireAuth(), getEarningsCalendar);
router.get('/news/latest', requireAuth(), getMarketNews);
router.get('/news/digest', requireAuth(), getNewsDigest);

router.get('/:symbol/quote', requireAuth(), getStockQuote);
router.get('/:symbol/candle', requireAuth(), getStockCandle);
router.get('/:symbol/profile', requireAuth(), getStockProfile);
router.get('/:symbol/news', requireAuth(), getStockNews);
router.get('/:symbol/metrics', requireAuth(), getStockMetrics);

// Legacy quote route kept for compatibility.
router.get('/:symbol', requireAuth(), getStockPrice);

module.exports = router;
