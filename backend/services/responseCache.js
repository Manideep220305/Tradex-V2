const cache = new Map();

const getCache = (key) => {
  const entry = cache.get(key);
  if (!entry) {
    return null;
  }

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.value;
};

const setCache = (key, value, ttlMs = 15000) => {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
};

const deleteCache = (key) => {
  cache.delete(key);
};

module.exports = {
  getCache,
  setCache,
  deleteCache,
};
