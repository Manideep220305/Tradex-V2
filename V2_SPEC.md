# TradeX V2 - Final Complete Prompt

I have an existing full-stack stock trading simulator called TradeX built with React + Vite (frontend) and Node.js + Express + MongoDB (backend). I want to upgrade it significantly. Here is exactly what needs to be done.

---

## Stack Changes
- Replace MongoDB + Mongoose with PostgreSQL. Use Supabase for hosted Postgres.
- Do not use Prisma. Use direct SQL from the backend with a simple Postgres client and parameterized queries.
- Replace JWT + bcrypt auth with Clerk. Details below.
- Replace direct Finnhub API calls from frontend with a backend proxy. All Finnhub requests must go through Express - never expose API key to frontend.
- Do NOT change any existing CSS or styling. Keep all current styles as-is.
- Currency is USD ($) throughout - all wallet balances, trade amounts, deposit/withdrawal limits, and UI labels must use USD.

---

## SQL Schema

Model these tables in Supabase Postgres with proper relations and foreign keys:
- `User` - `clerkUserId` (String, primary key), `email`, `name`, `walletBalance` (default 50000.00, Float), `isPro` (default false), `isDeleted` (default false)
- `Portfolio` - `id`, `userId` (FK -> User), `stockSymbol`, `quantity`, `avgBuyPrice`. Unique constraint on `(userId, stockSymbol)`
- `Order` - `id`, `userId` (FK -> User), `type` (enum: `BUY`, `SELL`, `DEPOSIT`, `WITHDRAWAL`), `stockSymbol` (String, nullable - null for DEPOSIT/WITHDRAWAL), `quantity` (Int, nullable - null for DEPOSIT/WITHDRAWAL), `price` (Float, nullable - null for DEPOSIT/WITHDRAWAL), `totalAmount` (Float, required for all types), `createdAt`
- `StockCache` - `symbol` (primary key), `price`, `change`, `lastUpdated`

Use SQL migrations or schema scripts to create and verify these tables, indexes, and constraints.

---

## Clerk Auth Implementation

### Frontend
- Wrap app with `<ClerkProvider>`
- Replace current login/register pages with Clerk's `<SignIn />` and `<SignUp />` components
- Use `useAuth()` to get session token
- Pass Clerk session token in `Authorization` header for all backend API calls

### Backend
- Use `clerkMiddleware()` and `requireAuth()` from `@clerk/express` to protect all private routes
- Remove all existing JWT middleware, bcrypt, and token generation logic
- Set up webhook endpoint at `POST /api/webhooks/clerk`
- Verify Clerk webhook signature using `svix` on every webhook request - reject unverified requests with 401
- On `user.created` event - upsert user into Postgres `User` table using `clerkUserId` as primary key. Must be idempotent - use upsert not insert to handle duplicate webhook firing safely
- On `user.deleted` event - hard delete the user row and cascade delete all related Portfolio and Order rows
- All controllers must identify users via `req.auth.userId` (Clerk userId). Never trust userId from request body or params.

---

## Wallet Top-up and Withdrawal
- Add `POST /api/wallet/deposit` and `POST /api/wallet/withdraw` as protected routes
- Both operations must use a database transaction (`BEGIN` / `COMMIT` / `ROLLBACK`) - read balance and update in the same transaction
- Deposit: validate amount is positive number, max $10,000 per transaction, update `walletBalance`, create `DEPOSIT` Order record with `stockSymbol: null`, `quantity: null`, `price: null`, `totalAmount: amount`
- Withdraw: validate amount is positive number, validate amount <= current balance inside transaction, update `walletBalance`, create `WITHDRAWAL` Order record with same null fields
- Both appear in transaction history as `DEPOSIT` and `WITHDRAWAL` type entries
- Reject negative amounts and zero via Zod before hitting controller

---

## Zod Validation (all trade routes)
- `POST /api/trade/buy` - `symbol: z.string().min(1)`, `quantity: z.number().int().positive()`
- `POST /api/trade/sell` - same as buy
- `POST /api/users/watchlist` - `symbol: z.string().min(1)`, `name: z.string().min(1)`
- `POST /api/wallet/deposit` - `amount: z.number().positive().max(10000)`
- `POST /api/wallet/withdraw` - `amount: z.number().positive()`
- All validation errors must return `400` with shape: `{ error: true, message: string, field: string }`

---

## Trading Logic - Atomicity and Edge Cases
- All buy/sell/deposit/withdraw operations must use a database transaction (`BEGIN` / `COMMIT` / `ROLLBACK`)
- Balance check must happen INSIDE the transaction, not before it
- If stock price is missing from cache and Finnhub is unreachable - reject the trade with error. Never use a hardcoded fallback price for trade execution.
- Sell must validate quantity owned inside the transaction before executing
- Account reset must be wrapped in a transaction - delete orders, delete portfolio, reset wallet to $50,000 atomically
- Frontend must debounce buy/sell buttons to prevent duplicate submissions on double-click

---

## Finnhub Backend Proxy

Create backend routes that proxy all Finnhub calls. Frontend never calls Finnhub directly:
- `GET /api/stocks/:symbol/quote` -> Finnhub `/quote` (cache-aside, 5 min TTL)
- `GET /api/stocks/:symbol/candle?timeframe=1D` -> Finnhub `/stock/candle`
- `GET /api/stocks/:symbol/profile` -> Finnhub `/stock/profile2`
- `GET /api/stocks/:symbol/news` -> Finnhub `/company-news`
- `GET /api/stocks/:symbol/metrics` -> Finnhub `/stock/metric`
- `GET /api/stocks/search?q=` -> Finnhub `/search`
- `GET /api/stocks/earnings` -> Finnhub `/calendar/earnings`

Timeframe to Finnhub resolution mapping (use exactly these values):
- `1D` -> resolution `5`, from = now minus 24 hours
- `1W` -> resolution `60`, from = now minus 7 days
- `1M` -> resolution `D`, from = now minus 30 days
- `YTD` -> resolution `D`, from = January 1 of current year

Cache-aside pattern for quote endpoint:
1. Check `StockCache` in DB
2. If fresh (< 5 min) -> return cached
3. If stale or missing -> fetch Finnhub -> update cache -> return
4. If Finnhub fails -> return last known cached value with `stale: true` flag
5. If no cache exists and Finnhub fails -> return error, never use hardcoded fallback

---

## Finnhub WebSocket Relay
- Backend opens one persistent WebSocket connection to `wss://ws.finnhub.io`
- Backend maintains a `ws` WebSocket server alongside Express on the same Node process
- Frontend clients connect to backend WebSocket and send `{ type: "subscribe", symbol: "AAPL" }` or `{ type: "unsubscribe", symbol: "AAPL" }`
- Max 20 symbols per frontend client - reject subscription beyond this limit
- Backend manages a subscription map - only subscribes to Finnhub for symbols at least one client is watching. Unsubscribe from Finnhub when no clients are watching a symbol.
- When Finnhub sends a price update, backend broadcasts `{ type: "price", symbol: string, price: number, timestamp: number }` to all subscribed frontend clients
- Reconnect strategy: if Finnhub WebSocket drops, reconnect with exponential backoff starting at 1s, doubling each retry, capped at 30s
- Heartbeat: ping frontend clients every 30s, disconnect unresponsive clients

---

## New Features

### Real OHLC Candlestick Chart
- Fetch from `/api/stocks/:symbol/candle?timeframe=1D` using resolution mapping above
- Render using Recharts `<ComposedChart>` with custom candlestick shape using `<Rectangle>` primitives for body and wicks (Recharts has no native candlestick)
- Handle empty or null candle response gracefully - show "No data available" state

### Company Profile Card
- Fetch from `/api/stocks/:symbol/profile` on stock selection
- Display logo, company name, exchange, industry, country on trade page

### News Sentiment Analysis
- Fetch latest 10 headlines from `/api/stocks/:symbol/news`
- If 0 articles returned - return `{ sentiment: "neutral", reason: "Insufficient data" }` without calling Gemini
- Send headlines to Gemini, prompt it to return strictly: `{ sentiment: "bullish" | "bearish" | "neutral", score: number (0-100), reason: string (max 20 words) }`
- Display as a badge on trade page (green/red/grey)

### Grounded Gemini AI Chat
- On each message assemble context: portfolio holdings, wallet balance, P/E ratio and beta from `/api/stocks/:symbol/metrics`
- Inject full context into Gemini system prompt
- Return structured portfolio risk insights
- If Gemini is unreachable - return graceful error message, do not crash server

---

## node-cron Jobs
- All cron jobs must explicitly set timezone to `America/New_York`
- Every 10 minutes: delete `StockCache` rows where `lastUpdated` is older than 30 minutes
- Every day at 9:30 AM America/New_York: pre-warm cache for AAPL, TSLA, MSFT, GOOGL, AMZN
- Daily earnings alert: fetch `/calendar/earnings` for next 7 days, log upcoming earnings for watchlisted symbols

---

## Security
- `helmet()` on Express app
- `express-rate-limit` on `/api/trade` - max 20 requests per minute, keyed by `req.auth.userId`
- `express-rate-limit` on `/api/ai/chat` - max 10 requests per minute, keyed by `req.auth.userId`
- `express-rate-limit` on `/api/wallet` - max 10 requests per minute, keyed by `req.auth.userId`
- All rate limiters fall back to IP if `req.auth.userId` is unavailable
- CORS restricted to frontend domain only
- Clerk webhook signature verification via `svix`
- Never read `isPro` or `userId` from request body - always from DB and `req.auth.userId`
- All API keys in `.env` only

---

## Existing Features to Keep
- Buy/sell simulation with wallet deduction and weighted average price calculation
- Portfolio tracking with live P&L
- Transaction history (now includes DEPOSIT and WITHDRAWAL)
- Watchlist with symbol search
- Pro tier gate for AI chat
- Mock payment upgrade endpoint
- Account reset
- All existing CSS and styling

---

## Implementation Order - do not skip or merge phases
1. Supabase Postgres connection + SQL schema - verify all tables, indexes, and constraints are created
2. Clerk auth - frontend provider, backend middleware, webhook sync with SQL upsert and hard delete
3. Swap all controllers to `req.auth.userId`, remove JWT/bcrypt entirely
4. Finnhub backend proxy - verify each route before moving on
5. Move all frontend calls to backend proxy
6. Wallet deposit/withdraw
7. OHLC chart + company profile card
8. News sentiment + grounded Gemini chat
9. WebSocket relay
10. node-cron jobs
11. Security hardening - helmet, rate limiting, CORS, Zod validation
