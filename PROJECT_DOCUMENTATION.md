# TradeX Project Documentation (Current Source Of Truth)

Last updated: March 27, 2026

This document is the single reliable handbook for the current TradeX codebase.

It covers:
- current architecture
- how auth works
- database schema
- backend APIs
- frontend flow
- local run steps
- deployment runbook
- debugging and error recovery

---

## 1. Project Summary

TradeX is a stock trading simulator with:
- Clerk authentication
- Postgres (Supabase) as the primary database
- Express backend with SQL queries (no Prisma)
- React + Vite frontend
- Finnhub integration through backend proxy APIs only
- Twelve Data historical candles for dashboard charting
- optional Pro state in DB (`is_pro`) and AI chat endpoint

All sensitive API keys are kept on backend or env files.

---

## 2. Current Tech Stack

### Frontend
- React 19
- Vite
- Clerk React SDK (`@clerk/clerk-react`)
- React Router
- Axios
- Recharts
- React Hot Toast

### Backend
- Node.js + Express
- Clerk Express SDK (`@clerk/express`)
- Postgres client (`pg`)
- Zod request validation
- Svix webhook verification for Clerk webhooks
- Axios for Finnhub calls
- Axios for Twelve Data historical candle calls
- node-cron for scheduled jobs
- ws for websocket relay

### Database
- Supabase-hosted Postgres
- SQL migrations in `backend/sql`

---

## 3. High Level Architecture

1. User signs in from frontend through Clerk UI components.
2. Frontend gets Clerk session token using `getToken()`.
3. Frontend sends `Authorization: Bearer <token>` to backend APIs.
4. Backend validates auth with `clerkMiddleware()` + `requireAuth()`.
5. Backend resolves current user via `ensurePostgresUserId(...)`.
6. Backend performs SQL operations on Postgres.
7. Backend proxies external market data through `/api/stocks/*`.
8. Live quote/profile/news still come from Finnhub, while chart candles come from Twelve Data.
9. Frontend renders watchlist, chart, portfolio, trades, and history from backend responses.

---

## 4. Folder Structure

### Root
- `frontend/` React app
- `backend/` Express server
- `MIGRATION_GUIDE.md` beginner migration guide
- `POSTGRES_CLERK_STABILIZATION_GUIDE.md` focused bug-fix and stabilization notes
- `PROJECT_DOCUMENTATION.md` this file

### Backend key areas
- `backend/server.js` app bootstrap and middleware wiring
- `backend/config/postgres.js` Postgres pool setup
- `backend/controllers/*` route handlers
- `backend/routes/*` API route definitions
- `backend/services/*` user linking, cron, websocket relay, Twelve Data helper
- `backend/validation/schemas.js` zod schemas
- `backend/middleware/validateRequest.js` schema validation middleware
- `backend/db/*` scripts (`migrate`, `test`, `verify`, `sync-clerk-users`)
- `backend/sql/*` SQL migration files

### Market data split
- Finnhub is used for live quote, profile, news, metrics, search, and earnings calendar.
- Twelve Data is used for historical chart candles so the dashboard can render price performance even when Finnhub candle access is blocked.
- Dashboard insight panels use `/api/stocks/movers`, `/api/trade/portfolio`, and `/api/trade/history`.
- Dashboard layout now places watchlist + movers in the left rail, with portfolio summary, recent activity, and selected-stock snapshot in the main area.

### Frontend key areas
- `frontend/src/main.jsx` ClerkProvider bootstrap
- `frontend/src/App.jsx` routes + protected route logic
- `frontend/src/pages/*` core screens
- `frontend/src/components/*` layout and dashboard widgets

---

## 5. Authentication Model (Clerk + Postgres Link)

### Backend middleware
- `clerkMiddleware(...)` is applied globally.
- Protected routes use `requireAuth()`.

### User identity linking
- Core resolver: `backend/services/userLinkService.js`
- Function: `ensurePostgresUserId(client, req)`

What it does:
1. Extracts auth data from request safely.
2. Handles both Clerk shapes:
- `req.auth()` function style
- object-style auth payload fallback
3. Extracts `userId` + claims/email.
4. If user exists in `users`, returns `clerk_user_id`.
5. If missing, attempts upsert user row using Clerk data.
6. Returns linked `clerk_user_id` for downstream SQL.

### Important implementation detail
In installed `@clerk/express` version, `req.auth` can be a function.  
Code must not rely only on `req.auth?.userId`.

---

## 6. Database Schema

Defined by:
- `backend/sql/001_init_postgres.sql`
- `backend/sql/002_add_watchlist_jsonb.sql`

### `users`
- `clerk_user_id` (PK, text)
- `email` (unique, required)
- `name` (required)
- `wallet_balance` numeric(14,2), default `50000.00`
- `is_pro` boolean, default `false`
- `is_deleted` boolean, default `false`
- `watchlist` jsonb, default `[]`
- `created_at`, `updated_at`

### `portfolios`
- `id` (bigserial PK)
- `user_id` FK -> `users.clerk_user_id` (cascade delete)
- `stock_symbol`
- `quantity`
- `avg_buy_price`
- unique (`user_id`, `stock_symbol`)

### `orders`
- `id` (bigserial PK)
- `user_id` FK -> `users.clerk_user_id` (cascade delete)
- `type` enum `order_type` = `BUY | SELL | DEPOSIT | WITHDRAWAL`
- `stock_symbol` nullable for deposit/withdrawal
- `quantity` nullable for deposit/withdrawal
- `price` nullable for deposit/withdrawal
- `total_amount` required
- `created_at`
- integrity check ensures trade fields vs wallet fields consistency

### `stock_cache`
- `symbol` (PK)
- `price`
- `change`
- `last_updated`

---

## 7. Backend API Reference

All routes below are protected with Clerk `requireAuth()` unless marked otherwise.

### 7.1 User routes (`/api/users`)

GET `/profile`
- Returns current linked user profile from Postgres.
- Response fields: `_id`, `name`, `email`, `walletBalance`, `watchlist`, `isPro`.

GET `/clerk-profile`
- Returns current Clerk user profile lookup from Postgres.

POST `/watchlist`
- Body schema:
```json
{
  "symbol": "AAPL",
  "name": "Apple Inc."
}
```
- Adds stock to watchlist (transaction + duplicate check).

DELETE `/watchlist/:symbol`
- Removes symbol from watchlist.

### 7.2 Trade routes (`/api/trade`)

POST `/buy`
- Body schema:
```json
{
  "stockSymbol": "AAPL",
  "quantity": 2
}
```
- Uses cached quote from `stock_cache`.
- Runs transaction:
  - lock user wallet
  - validate funds
  - insert BUY order
  - upsert/update portfolio
  - deduct balance

POST `/sell`
- Same body schema as buy.
- Transaction:
  - validate holdings (with row lock)
  - insert SELL order
  - update/delete portfolio row
  - credit balance

GET `/portfolio`
- Returns holdings with `stockSymbol`, `quantity`, `averagePrice`.

GET `/history`
- Returns all order history sorted by latest first.
- Includes BUY/SELL and DEPOSIT/WITHDRAWAL.

DELETE `/reset`
- Transaction:
  - delete orders
  - delete portfolios
  - reset wallet to `50000`

### 7.3 Stock routes (`/api/stocks`)

GET `/search?q=<text>`
- Finnhub symbol search proxy.

GET `/earnings`
- Earnings calendar proxy.

GET `/:symbol/quote`
- Cache-aside quote endpoint.
- Uses fresh cache if available.
- Falls back to API and updates cache.
- Falls back to stale cache on provider issues.

GET `/:symbol`
- Legacy alias of quote route.

GET `/:symbol/candle?timeframe=1D|1W|1M|YTD`
- Candle data proxy.
- If Finnhub returns 403 for plan limits, backend returns:
  - status 200
  - `s: "no_data"` payload

GET `/:symbol/profile`
- Company profile proxy.

GET `/:symbol/news`
- Company news proxy.

GET `/:symbol/metrics`
- Fundamentals/metrics proxy.

### 7.4 Wallet routes (`/api/wallet`)

POST `/deposit`
- Body:
```json
{
  "amount": 500
}
```
- Validation:
  - positive number
  - max 10000
- Transaction:
  - lock user balance
  - update wallet
  - create DEPOSIT order

POST `/withdraw`
- Body:
```json
{
  "amount": 100
}
```
- Validation:
  - positive number
- Transaction:
  - lock user balance
  - validate sufficient funds
  - update wallet
  - create WITHDRAWAL order

### 7.5 Payment routes (`/api/payment`)

POST `/mock-success`
- Marks `is_pro = true` for current user.
- Returns updated user shape.

### 7.6 AI routes (`/api/ai`)

POST `/chat`
- Body:
```json
{
  "message": "Should I diversify?",
  "portfolioContext": []
}
```
- Reads current user wallet from Postgres.
- Sends composed prompt to Gemini model.

### 7.7 Clerk webhook route (`/api/webhooks/clerk`)

POST `/api/webhooks/clerk` (not protected by `requireAuth()`)
- Must receive raw body.
- Verifies Svix signature.
- Handles:
  - `user.created`
  - `user.updated`
  - `user.deleted`

---

## 8. Validation Rules

Defined in `backend/validation/schemas.js` and enforced by `validateBody`.

- `buySellSchema`
  - `stockSymbol`: non-empty string
  - `quantity`: positive integer
- `watchlistSchema`
  - `symbol`: non-empty string
  - `name`: non-empty string
- `depositSchema`
  - `amount`: positive and `<= 10000`
- `withdrawSchema`
  - `amount`: positive

Validation error shape:
```json
{
  "error": true,
  "message": "human readable message",
  "field": "name"
}
```

---

## 9. Frontend Flow

### Auth and routing
- `frontend/src/main.jsx` wraps app with `ClerkProvider`.
- `frontend/src/App.jsx` has `ProtectedRoute`.
- Protected pages:
  - `/dashboard`
  - `/portfolio`
  - `/transactions`
  - `/ai`
  - `/pro`

### Token usage
- Pages call `useAuth().getToken()`.
- Token sent in Authorization header for all protected backend requests.
- Legacy `localStorage.userInfo.token` auth fallback was removed.

### Sidebar logout
- `signOut({ redirectUrl: '/' })`

---

## 10. Background Services

### Cron jobs (`backend/services/cronJobs.js`)
Timezone: `America/New_York`

- every 10 minutes:
  - cleanup old `stock_cache` entries older than 30 minutes
- 09:30 daily:
  - pre-warm common symbols (`AAPL`, `TSLA`, `MSFT`, `GOOGL`, `AMZN`)
- 08:00 daily:
  - earnings check for user watchlist symbols (next 7 days)

### Websocket relay (`backend/services/finnhubWsRelay.js`)
- Path: `/ws`
- Bridges Finnhub websocket stream to app clients
- Max symbols per client: 20
- Includes heartbeat and reconnect backoff

---

## 11. Environment Variables

### Backend `.env`

Required:
- `PORT`
- `DATABASE_URL`
- `CLERK_SECRET_KEY`
- `CLERK_PUBLISHABLE_KEY`
- `CLERK_WEBHOOK_SECRET` (needed for webhook verification)
- `FINNHUB_API_KEY`
- `GEMINI_API_KEY`

Notes:
- For Supabase URL, SSL is auto-enabled in `config/postgres.js`.
- Never commit real keys.

### Frontend `.env.local`

Required:
- `VITE_CLERK_PUBLISHABLE_KEY`
- `VITE_API_URL`

Typical local:
- `VITE_API_URL=http://localhost:3000`

---

## 12. Local Development Runbook

Run sequence (important):

1. Backend terminal:
```bash
cd backend
npm install
npm run db:test
npm run db:migrate
npm run db:verify
npm run db:sync-clerk
npm run dev
```

2. Frontend terminal:
```bash
cd frontend
npm install
npm run dev
```

3. Open frontend URL shown by Vite.

4. Sign in and test:
- `/api/users/profile` via app flow
- watchlist add/remove
- stock quote
- candle chart

---

## 13. Deployment Runbook (Cloud-First)

Use this sequence in every new environment:

1. Provision Postgres (Supabase project).
2. Configure backend env vars (all required keys).
3. Deploy backend service.
4. Run DB setup commands on backend environment:
- `npm run db:migrate`
- `npm run db:verify`
- `npm run db:sync-clerk`
5. Configure Clerk webhook endpoint to deployed backend:
- `https://<backend-domain>/api/webhooks/clerk`
6. Deploy frontend with:
- `VITE_API_URL=<backend-domain>`
- `VITE_CLERK_PUBLISHABLE_KEY=<clerk-publishable-key>`
7. Smoke test protected routes after sign-in.

---

## 14. Troubleshooting Matrix

### Error: `User is not linked in Postgres`
Possible causes:
- user missing in `users` table
- stale backend process serving old code
- auth extraction mismatch

Fixes:
1. Run `npm run db:sync-clerk`.
2. Ensure single backend process is running.
3. Restart backend after code/env changes.
4. Sign out and sign in once.

### Error: `EADDRINUSE: address already in use :::3000`
Cause:
- another process already uses port 3000.

Fix:
1. Find PID using `netstat -ano | findstr :3000`.
2. Kill PID.
3. Start one backend instance only.

### Watchlist add returns `400`
Common causes:
- missing/invalid auth token
- missing `name` or `symbol` body fields
- stock already exists in watchlist
- user-link issue

Check:
- Network response JSON body message
- backend logs for exact controller error

### Candle chart no data
Cause:
- Finnhub plan may block candle endpoint.

Current behavior:
- backend returns `200` with `s: "no_data"` so UI can show empty state gracefully.

---

## 15. Important Behavioral Notes

- Trade execution depends on `stock_cache` price.  
  If cache has no symbol and provider is unavailable, trade is rejected.

- Wallet operations are transaction-safe and logged in `orders`.

- Pro membership is currently enabled through mock endpoint `/api/payment/mock-success`.

- Frontend build warning about large chunk size is not a runtime blocker.

---

## 16. Documentation Map

Use these files for specific deep dives:
- `MIGRATION_GUIDE.md`
  - beginner migration explanation and roadmap
- `TRADEX_V2_ROADMAP.md`
  - prioritized feature roadmap for what to build next
- `POSTGRES_CLERK_STABILIZATION_GUIDE.md`
  - detailed notes for auth-linking and 400/500 stabilization
- `CLERK_WEBHOOK_DETAILED_EXPLANATION.md`
  - webhook + tunnel concepts and setup walkthrough
- `CLERK_BACKEND_500_FIX_NOTES.md`
  - backend middleware/env 500 diagnosis notes
- `FINNHUB_FREE_TIER_AUDIT.md`
  - official free-tier endpoint list and real key test results

If conflicts exist between docs, this file (`PROJECT_DOCUMENTATION.md`) is the canonical reference.
