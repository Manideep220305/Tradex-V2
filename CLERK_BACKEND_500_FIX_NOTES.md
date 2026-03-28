# Clerk Backend 500 Fix Notes

This document explains the 500 errors seen on:
- `GET /api/users/profile`
- `GET /api/stocks/:symbol`
- `GET /api/stocks/:symbol/candle`

and what was changed to fix them.

---

## 1. Symptoms

Frontend showed many `500 Internal Server Error` messages in dashboard pages.

Examples:
- `GET http://localhost:3000/api/users/profile 500`
- `GET http://localhost:3000/api/stocks/AAPL 500`
- `GET http://localhost:3000/api/stocks/AAPL/candle?timeframe=1D 500`

---

## 2. Root Cause

Primary root cause:
- Backend Clerk middleware was active for protected routes.
- `CLERK_PUBLISHABLE_KEY` was missing in backend env.
- Clerk threw before controllers executed.

That means requests failed in auth middleware layer, not business logic.

Secondary noise:
- React StrictMode in development re-runs effects, so the same failed request appears many times in console.

---

## 3. Changes Applied

### A) Added missing backend Clerk env variable
File:
- `backend/.env`

Added:
- `CLERK_PUBLISHABLE_KEY=...`

### B) Hardened Clerk middleware bootstrap
File:
- `backend/server.js`

Changes:
- Added startup validation for required Clerk env keys:
  - `CLERK_SECRET_KEY`
  - `CLERK_PUBLISHABLE_KEY`
- Updated middleware initialization to pass explicit keys:
  - `clerkMiddleware({ secretKey, publishableKey })`

### C) Added JSON API error response middleware
File:
- `backend/server.js`

This ensures backend errors return JSON payloads (`{ message: ... }`) instead of large HTML error pages.

---

## 4. Why This Fix Works

Before:
- Clerk middleware could not initialize correctly due missing publishable key.
- Protected API calls failed early with 500.

After:
- Required Clerk keys exist and are validated at startup.
- Clerk middleware receives explicit config.
- If any error happens again, frontend gets cleaner JSON errors for debugging.

---

## 5. Next Checks To Run

After restarting backend server, verify:

1. `GET /api/stocks/AAPL` without auth should be `401` (not `500`).
2. Authenticated `GET /api/users/profile` should return:
   - user profile if webhook-synced user exists
   - `404`/`400` with clear JSON message otherwise
3. Dashboard should stop showing middleware-level 500 spam.

---

## 6. Important Note

If `/api/users/profile` still fails after this fix, the likely issue is not Clerk keys anymore.
Then the next place to check is Clerk webhook sync (`user.created`) inserting the user row into Postgres `users` table.
