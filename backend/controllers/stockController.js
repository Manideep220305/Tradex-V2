const axios = require('axios');
const { pool } = require('../config/postgres');
const { fetchHistoricalCandles } = require('../services/twelveDataService');
const { getCache, setCache } = require('../services/responseCache');

const FINNHUB_BASE = 'https://finnhub.io/api/v1';

const getSymbol = (value) => (value || '').trim().toUpperCase();

const getFinnhub = async (path, params = {}) => {
    const token = process.env.FINNHUB_API_KEY;
    if (!token) {
        throw new Error('FINNHUB_API_KEY is not configured');
    }

    const response = await axios.get(`${FINNHUB_BASE}${path}`, {
        params: { ...params, token },
        timeout: 15000,
    });

    return response.data;
};

const getCachedStock = async (symbol) => {
    const result = await pool.query(
        `SELECT symbol, price, change, last_updated
         FROM stock_cache
         WHERE symbol = $1
         LIMIT 1`,
        [symbol]
    );

    if (result.rowCount === 0) {
        return null;
    }

    const row = result.rows[0];
    return {
        symbol: row.symbol,
        price: Number(row.price),
        change: Number(row.change),
        lastUpdated: row.last_updated,
    };
};

const upsertCachedStock = async (symbol, price, change) => {
    await pool.query(
        `INSERT INTO stock_cache (symbol, price, change, last_updated)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (symbol)
         DO UPDATE SET
           price = EXCLUDED.price,
           change = EXCLUDED.change,
           last_updated = NOW()`,
        [symbol, price, change]
    );
};

// @desc    Get quote with cache-aside strategy
// @route   GET /api/stocks/:symbol/quote
const getStockQuote = async (req, res) => {
    const symbol = getSymbol(req.params.symbol);

    if (!symbol) {
        return res.status(400).json({ message: 'Symbol is required' });
    }

    try {
        const stock = await getCachedStock(symbol);
        const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;

        if (stock && new Date(stock.lastUpdated).getTime() > fiveMinutesAgo) {
            return res.json({
                symbol,
                price: stock.price,
                change: stock.change,
                source: 'cache',
                stale: false,
            });
        }

        try {
            const quote = await getFinnhub('/quote', { symbol });
            const price = quote?.c;
            const change = quote?.dp;

            if (!price && stock) {
                return res.json({
                    symbol,
                    price: stock.price,
                    change: stock.change,
                    source: 'stale_cache',
                    stale: true,
                });
            }

            if (!price) {
                return res.status(502).json({ message: 'Quote unavailable from provider' });
            }

            await upsertCachedStock(symbol, Number(price), Number(change || 0));

            return res.json({ symbol, price: Number(price), change: Number(change || 0), source: 'api', stale: false });
        } catch (_providerError) {
            if (stock) {
                return res.json({
                    symbol,
                    price: stock.price,
                    change: stock.change,
                    source: 'emergency_cache',
                    stale: true,
                });
            }

            return res.status(502).json({ message: 'Price unavailable' });
        }
    } catch (_error) {
        return res.status(500).json({ message: 'Failed to fetch quote' });
    }
};

// @desc    Get historical candles
// @route   GET /api/stocks/:symbol/candle
const getStockCandle = async (req, res) => {
    const symbol = getSymbol(req.params.symbol);
    const timeframe = req.query.timeframe || '1D';

    if (!symbol) {
        return res.status(400).json({ message: 'Symbol is required' });
    }

    try {
        const data = await fetchHistoricalCandles(symbol, timeframe);
        return res.json(data);
    } catch (error) {
        return res.status(502).json({
            message: 'Failed to fetch candle data',
            reason: error?.response?.data?.message || error.message,
        });
    }
};

// @desc    Get company profile
// @route   GET /api/stocks/:symbol/profile
const getStockProfile = async (req, res) => {
    const symbol = getSymbol(req.params.symbol);

    if (!symbol) {
        return res.status(400).json({ message: 'Symbol is required' });
    }

    try {
        const data = await getFinnhub('/stock/profile2', { symbol });
        return res.json(data);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to fetch company profile' });
    }
};

// @desc    Get company news
// @route   GET /api/stocks/:symbol/news
const getStockNews = async (req, res) => {
    const symbol = getSymbol(req.params.symbol);
    const today = new Date();
    const fromDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const format = (d) => d.toISOString().slice(0, 10);

    if (!symbol) {
        return res.status(400).json({ message: 'Symbol is required' });
    }

    try {
        const data = await getFinnhub('/company-news', {
            symbol,
            from: format(fromDate),
            to: format(today),
        });
        return res.json(data);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to fetch company news' });
    }
};

// @desc    Get stock metrics
// @route   GET /api/stocks/:symbol/metrics
const getStockMetrics = async (req, res) => {
    const symbol = getSymbol(req.params.symbol);

    if (!symbol) {
        return res.status(400).json({ message: 'Symbol is required' });
    }

    try {
        const data = await getFinnhub('/stock/metric', { symbol, metric: 'all' });
        return res.json(data);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to fetch stock metrics' });
    }
};

// @desc    Search symbols
// @route   GET /api/stocks/search
const searchStocks = async (req, res) => {
    const q = (req.query.q || '').trim();

    if (!q) {
        return res.status(400).json({ message: 'Query parameter q is required' });
    }

    try {
        const data = await getFinnhub('/search', { q });
        return res.json(data);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to search stocks' });
    }
};

// @desc    Get market movers from a curated liquid stock list
// @route   GET /api/stocks/movers
const getMarketMovers = async (_req, res) => {
    const symbols = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA', 'META', 'GOOGL', 'AMD', 'NFLX', 'COST'];
    const cacheKey = 'stocks:movers';

    const cached = getCache(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    try {
        const quotes = await Promise.all(symbols.map(async (symbol) => {
            const data = await getFinnhub('/quote', { symbol });
            return {
                symbol,
                price: Number(data?.c || 0),
                change: Number(data?.d || 0),
                percentChange: Number(data?.dp || 0),
            };
        }));

        const sorted = quotes
            .filter((item) => Number.isFinite(item.price) && item.price > 0)
            .sort((a, b) => b.percentChange - a.percentChange);

        const payload = {
            gainers: sorted.slice(0, 3),
            losers: [...sorted].sort((a, b) => a.percentChange - b.percentChange).slice(0, 3),
        };

        setCache(cacheKey, payload, 30000);
        res.json(payload);
    } catch (_error) {
        res.status(502).json({ message: 'Failed to fetch market movers' });
    }
};

// @desc    Earnings calendar
// @route   GET /api/stocks/earnings
const getEarningsCalendar = async (_req, res) => {
    try {
        const data = await getFinnhub('/calendar/earnings');
        return res.json(data);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to fetch earnings calendar' });
    }
};

// @desc    Get Stock Price (Cached)
// @route   GET /api/stocks/:symbol
const getStockPrice = async (req, res) => {
    return getStockQuote(req, res);
};

module.exports = {
    getStockPrice,
    getStockQuote,
    getStockCandle,
    getStockProfile,
    getStockNews,
    getStockMetrics,
    searchStocks,
    getMarketMovers,
    getEarningsCalendar,
};
