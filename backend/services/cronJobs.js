const cron = require('node-cron');
const axios = require('axios');
const { pool } = require('../config/postgres');

const FINNHUB_BASE = 'https://finnhub.io/api/v1';
const TIMEZONE = 'America/New_York';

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

const upsertQuoteCache = async (symbol, quote) => {
  const price = Number(quote?.c);
  if (!Number.isFinite(price) || price <= 0) {
    return;
  }

  const change = Number(quote?.dp || 0);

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

const startCronJobs = () => {
  cron.schedule('*/10 * * * *', async () => {
    try {
      await pool.query(
        `DELETE FROM stock_cache
         WHERE last_updated < NOW() - INTERVAL '30 minutes'`
      );
    } catch (error) {
      console.error('Cron cache cleanup failed:', error.message);
    }
  }, { timezone: TIMEZONE });

  cron.schedule('30 9 * * *', async () => {
    try {
      const symbols = ['AAPL', 'TSLA', 'MSFT', 'GOOGL', 'AMZN'];
      for (const symbol of symbols) {
        const quote = await getFinnhub('/quote', { symbol });
        await upsertQuoteCache(symbol, quote);
      }
    } catch (error) {
      console.error('Cron pre-warm failed:', error.message);
    }
  }, { timezone: TIMEZONE });

  cron.schedule('0 8 * * *', async () => {
    try {
      const calendar = await getFinnhub('/calendar/earnings');
      const earnings = Array.isArray(calendar?.earningsCalendar)
        ? calendar.earningsCalendar
        : Array.isArray(calendar?.earnings)
          ? calendar.earnings
          : [];

      const watchSymbols = new Set();
      const usersResult = await pool.query('SELECT watchlist FROM users');
      for (const row of usersResult.rows) {
        const watchlist = Array.isArray(row.watchlist) ? row.watchlist : [];
        for (const item of watchlist) {
          if (item?.symbol) {
            watchSymbols.add(String(item.symbol).toUpperCase());
          }
        }
      }

      const now = new Date();
      const horizon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      const upcoming = earnings.filter((item) => {
        const symbol = String(item?.symbol || '').toUpperCase();
        if (!watchSymbols.has(symbol)) {
          return false;
        }

        const dateText = item?.date || item?.reportDate;
        if (!dateText) {
          return false;
        }

        const reportDate = new Date(dateText);
        return reportDate >= now && reportDate <= horizon;
      });

      if (upcoming.length > 0) {
        console.log('Upcoming watchlist earnings (next 7 days):');
        for (const event of upcoming) {
          console.log(`${event.symbol} on ${event.date || event.reportDate}`);
        }
      }
    } catch (error) {
      console.error('Cron earnings check failed:', error.message);
    }
  }, { timezone: TIMEZONE });
};

module.exports = {
  startCronJobs,
};
