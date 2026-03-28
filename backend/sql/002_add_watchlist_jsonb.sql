-- TradeX V2 Phase 2: add Postgres watchlist storage on users table
-- Keeps watchlist as JSON array of objects: [{"symbol":"AAPL","name":"Apple Inc."}]

ALTER TABLE users
ADD COLUMN IF NOT EXISTS watchlist JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE users
SET watchlist = '[]'::jsonb
WHERE watchlist IS NULL;
