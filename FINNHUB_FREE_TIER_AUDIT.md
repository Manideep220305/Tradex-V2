# Finnhub Free Tier Endpoint Audit

Date: March 28, 2026

This file documents two things:
1. Which Finnhub endpoints are marked free in the official Finnhub API docs.
2. What happened when I tested those endpoints with the API key currently used in this project.

Official docs source:
- `https://finnhub.io/docs/api`

Method used:
- Parsed the Finnhub docs HTML and extracted endpoints where the docs metadata does not mark the endpoint as premium.
- Called each free-marked endpoint with the current project API key.
- Recorded the HTTP status and a short response summary.

Important note:
- “Free tier” here means “not marked premium in the current Finnhub docs.”
- A few endpoints return large datasets even though they are free-marked.
- Candle history is still a separate case and is not free on this key.

## Free-marked endpoints in the current docs

All of the following endpoints were marked free in the docs at the time of this audit:

- `GET /calendar/earnings`
- `GET /calendar/ipo`
- `GET /company-news`
- `GET /country`
- `GET /covid19/us`
- `GET /crypto/exchange`
- `GET /crypto/symbol`
- `GET /fda-advisory-committee-calendar`
- `GET /forex/exchange`
- `GET /forex/symbol`
- `GET /news`
- `GET /quote`
- `GET /search`
- `GET /stock/earnings`
- `GET /stock/filings`
- `GET /stock/financials-reported`
- `GET /stock/insider-sentiment`
- `GET /stock/insider-transactions`
- `GET /stock/lobbying`
- `GET /stock/market-holiday`
- `GET /stock/market-status`
- `GET /stock/metric`
- `GET /stock/peers`
- `GET /stock/profile2`
- `GET /stock/recommendation`
- `GET /stock/symbol`
- `GET /stock/usa-spending`
- `GET /stock/uspto-patent`
- `GET /stock/visa-application`

## What worked on your current key

All 29 free-marked endpoints returned `200 OK` during the audit.

- `GET /calendar/earnings` returned `object(keys=earningsCalendar)`
- `GET /calendar/ipo` returned `object(keys=ipoCalendar)`
- `GET /company-news` returned `array(len=240)`
- `GET /country` returned `array(len=249)`
- `GET /covid19/us` returned `array(len=63)`
- `GET /crypto/exchange` returned `array(len=12)`
- `GET /crypto/symbol` returned `array(len=3470)`
- `GET /fda-advisory-committee-calendar` returned `array(len=581)`
- `GET /forex/exchange` returned `array(len=11)`
- `GET /forex/symbol` returned `array(len=120)`
- `GET /news` returned `array(len=100)`
- `GET /quote` returned `object(keys=c,d,dp,h,l,o,pc,t)`
- `GET /search` returned `object(keys=count,result)`
- `GET /stock/earnings` returned `array(len=4)`
- `GET /stock/filings` returned `array(len=80)`
- `GET /stock/financials-reported` returned `object(keys=cik,data,symbol)`
- `GET /stock/insider-sentiment` returned `object(keys=data,symbol)`
- `GET /stock/insider-transactions` returned `object(keys=data,symbol)`
- `GET /stock/lobbying` returned `object(keys=data,symbol)`
- `GET /stock/market-holiday` returned `object(keys=data,exchange,timezone)`
- `GET /stock/market-status` returned `object(keys=exchange,holiday,isOpen,session,t,timezone)`
- `GET /stock/metric` returned `object(keys=metric,metricType,series,symbol)`
- `GET /stock/peers` returned `array(len=12)`
- `GET /stock/profile2` returned `object(keys=country,currency,estimateCurrency,exchange,finnhubIndustry,ipo,logo,marketCapitalization)`
- `GET /stock/recommendation` returned `array(len=4)`
- `GET /stock/symbol` returned `array(len=30215)`
- `GET /stock/usa-spending` returned `object(keys=data,symbol)`
- `GET /stock/uspto-patent` returned `object(keys=data,symbol)`
- `GET /stock/visa-application` returned `object(keys=data,symbol)`

## What did not work for candle history

This endpoint is the key exception for chart history:

- `GET /stock/candle` returned `403`
- Response body: `You don't have access to this resource.`

That means:
- quote/search/profile/news-style endpoints are available on the current key
- historical candle data is blocked for this key on the current plan

## Practical conclusion for TradeX

- The dashboard can keep using `quote`, `search`, `profile2`, `company-news`, and similar free-marked endpoints.
- The stock chart cannot rely on `stock/candle` for this key.
- If we want a chart fallback, we need to build it from our own stored history or another historical data source.

## Notes for future debugging

- If Finnhub behavior changes later, re-run the same audit.
- If a free-marked endpoint starts failing, check whether the key was rotated, the plan changed, or the endpoint was reclassified in the docs.
