const axios = require('axios');
const { pool } = require('../config/postgres');
const { fetchHistoricalCandles } = require('../services/twelveDataService');
const { getCache, setCache } = require('../services/responseCache');
const { ensurePostgresUserId } = require('../services/userLinkService');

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

const IMPACT_KEYWORDS = [
    'federal reserve', 'fed', 'interest rate', 'rates', 'inflation', 'cpi', 'ppi',
    'gdp', 'recession', 'yield', 'treasury', 'fomc', 'employment', 'jobs report',
    'tariff', 'sanction', 'guidance', 'earnings', 'outlook', 'downgrade',
    'upgrade', 'sec', 'antitrust', 'opec', 'oil', 'geopolitical', 'war',
    'stimulus', 'policy', 'banking', 'liquidity', 'credit', 'volatility'
];

const toIsoDate = (date) => date.toISOString().slice(0, 10);

const normalizeNewsItem = (item, symbol = '') => ({
    id: item.id || item.url || `${item.headline || 'headline'}-${item.datetime || Date.now()}`,
    headline: item.headline || '',
    summary: item.summary || '',
    source: item.source || '',
    url: item.url || '',
    datetime: item.datetime || null,
    image: item.image || '',
    symbol: symbol || item.related || '',
});

const dedupeNews = (items = []) => {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        const key = `${item.headline || ''}|${item.datetime || ''}|${item.url || ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
    }
    return out;
};

const sortNewsDesc = (items = []) =>
    [...items].sort((a, b) => Number(b.datetime || 0) - Number(a.datetime || 0));

const looksMarketImpactful = (item) => {
    const text = `${item?.headline || ''} ${item?.summary || ''}`.toLowerCase();
    return IMPACT_KEYWORDS.some((keyword) => text.includes(keyword));
};

const fetchCompanyNewsForSymbols = async (symbols = [], days = 7, perSymbol = 4) => {
    if (!symbols.length) return [];

    const today = new Date();
    const fromDate = new Date(today.getTime() - days * 24 * 60 * 60 * 1000);

    const results = await Promise.allSettled(
        symbols.map(async (symbol) => {
            const rows = await getFinnhub('/company-news', {
                symbol,
                from: toIsoDate(fromDate),
                to: toIsoDate(today),
            });
            return Array.isArray(rows)
                ? rows.slice(0, perSymbol).map((item) => normalizeNewsItem(item, symbol))
                : [];
        })
    );

    return sortNewsDesc(
        dedupeNews(
            results.flatMap((entry) => (entry.status === 'fulfilled' ? entry.value : []))
        )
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

// @desc    Get latest market news
// @route   GET /api/stocks/news/latest
const getMarketNews = async (req, res) => {
    const category = (req.query.category || 'general').trim().toLowerCase();
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 24, 60));
    const cacheKey = `stocks:market-news:${category}:${limit}`;

    const cached = getCache(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    try {
        const data = await getFinnhub('/news', { category });
        const items = Array.isArray(data) ? data.slice(0, limit) : [];
        setCache(cacheKey, items, 60000);
        return res.json(items);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to fetch market news' });
    }
};

// @desc    Get personalized market-impact digest
// @route   GET /api/stocks/news/digest
const getNewsDigest = async (req, res) => {
    const client = await pool.connect();
    try {
        const userId = await ensurePostgresUserId(client, req);
        if (!userId) {
            return res.status(400).json({ message: 'User is not linked in Postgres' });
        }

        const cacheKey = `stocks:news:digest:${userId}`;
        const cached = getCache(cacheKey);
        if (cached) {
            return res.json(cached);
        }

        const [userResult, portfolioResult, marketRows] = await Promise.all([
            client.query(
                `SELECT watchlist
                 FROM users
                 WHERE clerk_user_id = $1
                 LIMIT 1`,
                [userId]
            ),
            client.query(
                `SELECT stock_symbol
                 FROM portfolios
                 WHERE user_id = $1
                 ORDER BY quantity DESC, stock_symbol
                 LIMIT 8`,
                [userId]
            ),
            getFinnhub('/news', { category: 'general' }),
        ]);

        const watchlistSymbolsRaw = userResult.rowCount
            ? (Array.isArray(userResult.rows[0].watchlist) ? userResult.rows[0].watchlist : [])
            : [];
        const watchlistSymbols = watchlistSymbolsRaw
            .map((item) => String(item?.symbol || '').toUpperCase())
            .filter(Boolean)
            .slice(0, 8);

        const portfolioSymbols = portfolioResult.rows
            .map((row) => String(row.stock_symbol || '').toUpperCase())
            .filter(Boolean);

        const marketItemsRaw = Array.isArray(marketRows) ? marketRows : [];
        const marketImpact = sortNewsDesc(
            dedupeNews(
                marketItemsRaw
                    .map((item) => normalizeNewsItem(item))
                    .filter((item) => item.headline && looksMarketImpactful(item))
            )
        ).slice(0, 14);

        const fallbackMarket = sortNewsDesc(
            dedupeNews(marketItemsRaw.map((item) => normalizeNewsItem(item)))
        ).slice(0, 14);

        const [portfolioNews, watchlistNews] = await Promise.all([
            fetchCompanyNewsForSymbols(portfolioSymbols, 7, 4),
            fetchCompanyNewsForSymbols(watchlistSymbols, 7, 4),
        ]);

        const payload = {
            marketImpact: marketImpact.length ? marketImpact : fallbackMarket,
            portfolio: portfolioNews.slice(0, 18),
            watchlist: watchlistNews.slice(0, 18),
            meta: {
                portfolioSymbols: portfolioSymbols.length,
                watchlistSymbols: watchlistSymbols.length,
            },
        };

        setCache(cacheKey, payload, 60000);
        return res.json(payload);
    } catch (_error) {
        return res.status(502).json({ message: 'Failed to build news digest' });
    } finally {
        client.release();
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
    getMarketNews,
    getNewsDigest,
    getStockMetrics,
    searchStocks,
    getMarketMovers,
    getEarningsCalendar,
};
