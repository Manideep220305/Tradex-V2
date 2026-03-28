# TradeX V2 Roadmap

This roadmap turns the current app gaps into a simple build order.

## 1. Must-Have Next

These are the features that make TradeX feel much closer to a real trading app.

- True OHLC candlestick chart with volume
  - Replace the current simplified price area chart with a real candlestick view.
  - Add volume bars below it if possible.

- Open orders and order history details
  - Show pending, filled, canceled, and partial order states.
  - Right now TradeX only has instant buy/sell simulation.

- Portfolio analytics
  - Show unrealized P/L, realized P/L, allocation, and total return.
  - Add a cleaner breakdown of what the user owns.

- Price alerts
  - Let the user set alerts for symbols in the watchlist.
  - Notify when price crosses a threshold.

- Earnings calendar widget
  - Show upcoming earnings for watchlist symbols.
  - TradeX already has the backend earnings route, so this fits well.

## 2. Nice-To-Have Next

These improve the experience and make the app feel richer, but they are not urgent blockers.

- Watchlist news feed
  - Show the latest headline per watched symbol.

- Market discovery section
  - Add top gainers, top losers, most active, and trending stocks.

- Technical indicators
  - Add SMA, EMA, RSI, MACD, or VWAP toggles on the chart.

- Risk helper
  - Add a simple diversification warning or position sizing hint.

- Better account settings
  - Add profile/preferences screens and clean auth/account info.

## 3. Advanced Later

These are more polished broker-like features that can come after the core app feels complete.

- Margin / buying power model
- Support ticket or admin tools
- Execution notifications
- Sector comparison charts
- Benchmark comparison against SPY or QQQ
- Full activity audit log

## 4. Recommended Build Order

1. Candlestick chart
2. Open orders / history clarity
3. Portfolio analytics
4. Alerts and earnings widget
5. Watchlist news feed
6. Market discovery and indicators
7. Risk helper and settings

## 5. Current Rule For TradeX

- Keep the app beginner-friendly.
- Build only what adds real trading value.
- Prefer real backend data over fake placeholders.
- Keep the current design language unless a feature needs a new layout.

