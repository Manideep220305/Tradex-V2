# TradeX Owner Session Summary

Short version of what is done so far.

## Done
- Supabase Postgres is connected and schema is created.
- Postgres tables verified: `users`, `portfolios`, `orders`, `stock_cache`.
- Clerk frontend publishable key setup is done.
- Clerk backend foundation is done (middleware + webhook route + sync logic), but backend secrets are still missing.
- Finnhub proxy endpoints were added in backend (search, quote, candle, profile, news, metrics, earnings).
- Frontend watchlist search now uses backend proxy instead of direct Finnhub browser call.
- Wallet endpoints added:
  - `POST /api/wallet/deposit`
  - `POST /api/wallet/withdraw`
- Wallet operations are transaction-safe in Postgres.
- Zod validation added and wired for:
  - trade buy/sell
  - watchlist add
  - wallet deposit/withdraw
- Finnhub WebSocket relay added in backend (`/ws`) with subscribe/unsubscribe, heartbeat, and reconnect backoff.
- Node-cron jobs added with `America/New_York` timezone for cache cleanup, pre-warm, and earnings logging.
- Trade page now uses real candle endpoint for chart data and shows a company profile card from backend profile endpoint.

## Still Needed
- Fill backend Clerk secrets in `.env`:
  - `CLERK_SECRET_KEY`
  - `CLERK_WEBHOOK_SECRET`
- Complete full backend auth switch to Clerk (`req.auth.userId`) for all protected controllers.
- Remove old JWT/bcrypt flows after Clerk path is fully validated.
- Remaining non-Clerk feature work still pending: news sentiment analysis and grounded AI chat context upgrade, plus full candlestick rendering style requirement.

## Current Risk Note
- Until Clerk backend secrets are set and user sync is active, Postgres wallet actions can fail for users not yet linked in Postgres.

## Next Recommended Step
1. Add Clerk backend secrets.
2. Test webhook sync by creating a Clerk user.
3. Finish auth migration route-by-route.
