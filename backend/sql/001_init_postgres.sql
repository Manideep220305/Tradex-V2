-- TradeX V2 Phase 1 SQL schema
-- Idempotent create statements for Supabase Postgres.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_type') THEN
        CREATE TYPE order_type AS ENUM ('BUY', 'SELL', 'DEPOSIT', 'WITHDRAWAL');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS users (
    clerk_user_id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    wallet_balance NUMERIC(14, 2) NOT NULL DEFAULT 50000.00,
    is_pro BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portfolios (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(clerk_user_id) ON DELETE CASCADE,
    stock_symbol TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    avg_buy_price NUMERIC(14, 4) NOT NULL CHECK (avg_buy_price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, stock_symbol)
);

CREATE TABLE IF NOT EXISTS orders (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(clerk_user_id) ON DELETE CASCADE,
    type order_type NOT NULL,
    stock_symbol TEXT NULL,
    quantity INTEGER NULL CHECK (quantity IS NULL OR quantity > 0),
    price NUMERIC(14, 4) NULL CHECK (price IS NULL OR price >= 0),
    total_amount NUMERIC(14, 4) NOT NULL CHECK (total_amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT orders_trade_fields_consistency CHECK (
        (
            type IN ('BUY', 'SELL')
            AND stock_symbol IS NOT NULL
            AND quantity IS NOT NULL
            AND price IS NOT NULL
        )
        OR
        (
            type IN ('DEPOSIT', 'WITHDRAWAL')
            AND stock_symbol IS NULL
            AND quantity IS NULL
            AND price IS NULL
        )
    )
);

CREATE TABLE IF NOT EXISTS stock_cache (
    symbol TEXT PRIMARY KEY,
    price NUMERIC(14, 4) NOT NULL,
    change NUMERIC(14, 4) NOT NULL,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_created_at ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_cache_last_updated ON stock_cache(last_updated);
CREATE INDEX IF NOT EXISTS idx_portfolios_user_symbol ON portfolios(user_id, stock_symbol);
