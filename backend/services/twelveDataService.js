const axios = require('axios');

const TWELVE_DATA_BASE = 'https://api.twelvedata.com';

const getTwelveData = async (path, params = {}) => {
  const apikey = process.env.TWELVE_DATA_API_KEY;

  if (!apikey) {
    throw new Error('TWELVE_DATA_API_KEY is not configured');
  }

  const response = await axios.get(`${TWELVE_DATA_BASE}${path}`, {
    params: { ...params, apikey },
    timeout: 15000,
  });

  return response.data;
};

const getTimeframeConfig = (timeframe = '1D') => {
  switch (timeframe) {
    case '1W':
      return { interval: '1h', outputsize: 168 };
    case '1M':
      return { interval: '1day', outputsize: 31 };
    case 'YTD':
      return { interval: '1day', outputsize: 260 };
    case '1D':
    default:
      return { interval: '5min', outputsize: 96 };
  }
};

const parseTwelveTimestamp = (ts) => {
  if (!ts) {
    return null;
  }

  const raw = String(ts).trim();
  const normalized = raw.includes(' ')
    ? raw.replace(' ', 'T')
    : raw.includes('T')
      ? raw
      : `${raw}T00:00:00`;

  const withTimezone = /[zZ]$|[+-]\d{2}:\d{2}$/.test(normalized)
    ? normalized
    : `${normalized}Z`;

  const parsed = Date.parse(withTimezone);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeTimeSeries = (data, symbol, timeframe) => {
  const values = Array.isArray(data?.values) ? [...data.values].reverse() : [];

  if (!values.length) {
    return {
      symbol,
      timeframe,
      s: 'no_data',
      t: [],
      c: [],
      o: [],
      h: [],
      l: [],
      v: [],
      source: 'twelvedata',
      reason: data?.message || data?.status || 'No historical values returned',
    };
  }

  const timestamps = [];
  const opens = [];
  const highs = [];
  const lows = [];
  const closes = [];
  const volumes = [];

  for (const row of values) {
    const ts = row?.datetime || row?.date;
    const open = Number(row?.open);
    const high = Number(row?.high);
    const low = Number(row?.low);
    const close = Number(row?.close);
    const volume = Number(row?.volume || 0);

    if (!ts || !Number.isFinite(close)) {
      continue;
    }

    const parsed = parseTwelveTimestamp(ts);
    if (!Number.isFinite(parsed)) {
      continue;
    }

    timestamps.push(Math.floor(parsed / 1000));
    opens.push(Number.isFinite(open) ? open : close);
    highs.push(Number.isFinite(high) ? high : close);
    lows.push(Number.isFinite(low) ? low : close);
    closes.push(close);
    volumes.push(Number.isFinite(volume) ? volume : 0);
  }

  if (!timestamps.length) {
    return {
      symbol,
      timeframe,
      s: 'no_data',
      t: [],
      c: [],
      o: [],
      h: [],
      l: [],
      v: [],
      source: 'twelvedata',
      reason: 'Historical values could not be normalized',
    };
  }

  return {
    symbol,
    timeframe,
    s: 'ok',
    t: timestamps,
    o: opens,
    h: highs,
    l: lows,
    c: closes,
    v: volumes,
    source: 'twelvedata',
  };
};

const fetchHistoricalCandles = async (symbol, timeframe = '1D') => {
  const { interval, outputsize } = getTimeframeConfig(timeframe);
  const payload = await getTwelveData('/time_series', {
    symbol,
    interval,
    outputsize,
  });

  return normalizeTimeSeries(payload, symbol, timeframe);
};

module.exports = {
  fetchHistoricalCandles,
};
