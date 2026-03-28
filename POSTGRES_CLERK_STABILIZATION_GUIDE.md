# Postgres + Clerk Stabilization Guide (Deployment-Friendly)

## Why this file exists
This documents the exact fixes made to stop:
- `User is not linked in Postgres`
- Random `400` errors on `/api/users/profile` and `/api/users/watchlist`
- Mixed auth behavior after login/logout

## What was going wrong
1. Frontend was mixing two auth systems:
- Clerk token (`getToken()`)
- Old `localStorage.userInfo.token`

2. Backend expects Clerk-authenticated identity, but some requests reached backend with inconsistent token flow.

3. User linkage logic was too strict in some token-claim shapes, so user ID extraction could fail.

4. Postgres did not have the current signed-in Clerk user row yet.

5. Runtime mismatch in Clerk request shape:
- In the installed `@clerk/express` version, `req.auth` is a function (`req.auth()`), not always a plain object.
- Code reading `req.auth?.userId` can fail and resolve to `undefined`, causing user-link failures.

## What was changed

### Backend
- File: `backend/services/userLinkService.js`
- Added safer identity extraction:
  - Supports both `req.auth()` function shape and object shape
  - Uses `getAuth(req)` fallback
  - Reads `userId` from normalized auth object
  - Falls back to claim keys like `sub`, `user_id`, `userId`, `uid`
- Improved claim parsing for email and name fields.

- Files:
  - `backend/controllers/aiController.js`
  - `backend/controllers/userController.js`
- Replaced direct `req.auth?.userId` usage with `getAuth(req).userId`.

- File: `backend/db/sync-clerk-users.js` (already present from prior step)
- Script upserts Clerk users into Postgres.

### Frontend
Token flow cleanup: all API calls now use only Clerk token.
- Updated:
  - `frontend/src/pages/TradePage.jsx`
  - `frontend/src/components/dashboard/Watchlist.jsx`
  - `frontend/src/components/dashboard/StockChart.jsx`
  - `frontend/src/pages/PortfolioPage.jsx`
  - `frontend/src/pages/TransactionsPage.jsx`
  - `frontend/src/pages/proPage.jsx`
  - `frontend/src/pages/ChatPage.jsx`

Auth UX cleanup:
- `frontend/src/components/Sidebar.jsx`
  - Logout now uses Clerk `signOut({ redirectUrl: '/' })` only.
- Route protection and auth redirects were already aligned in earlier steps.

### Data sync executed
- Ran `npm run db:sync-clerk` in backend.
- Result: Clerk users were successfully upserted into Postgres.

## Commands used to verify
From `backend`:
1. `npm run db:test`
2. `npm run db:verify`
3. `npm run db:sync-clerk`

From `frontend`:
1. `npm run build`

All commands completed successfully.

## Deploy-safe checklist (do this on every new environment)
1. Set backend env vars:
- `DATABASE_URL`
- `CLERK_SECRET_KEY`
- `CLERK_PUBLISHABLE_KEY`
- `FINNHUB_API_KEY`

2. Run DB schema migration:
- `npm run db:migrate`

3. Run Clerk-to-Postgres sync once:
- `npm run db:sync-clerk`

4. Start backend and frontend.

5. Verify these routes while signed in:
- `GET /api/users/profile`
- `POST /api/users/watchlist`
- `GET /api/stocks/AAPL`
- `GET /api/stocks/AAPL/candle?timeframe=1D`

## Important note
Do not reintroduce `localStorage.userInfo.token` for auth.  
Clerk token should remain the single source of truth for authorization.
