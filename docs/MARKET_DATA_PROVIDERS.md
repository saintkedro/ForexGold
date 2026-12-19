# Market data providers (dashboard)

Evaluation for the **web** market layer only. Research data remains per [MARKET_DATA_AUDIT.md](./MARKET_DATA_AUDIT.md).

## Requirements

| Need | Notes |
| --- | --- |
| Ten symbols | Majors + XAUUSD, XAGUSD, EURJPY (see `web/src/server/market/instruments.ts`) |
| Bars | M1–D1 for charts and indicators on **completed** candles |
| Redistribution | Public visitor quotes via **TradingView** until a commercial display plan is approved |
| Server dev/paper | Twelve Data Basic (8 req/min) behind indicative labels |

## Twelve Data

- **Pros:** Broad FX/metal coverage, familiar REST API, optional WS on paid tiers.
- **Cons:** Basic plan rate limits; display/redistribution requires Venture+ for visitor-facing API quotes.
- **Usage in ForexGold:** Server adapter only; `TWELVE_DATA_API_KEY` env-gated. Stub when missing.

## Alternatives (not integrated in v2)

| Provider | Notes |
| --- | --- |
| Polygon / Massive | Strong equities; FX coverage varies by plan |
| OANDA / IBKR | Broker-tied; execution licensing separate |
| Dukascopy | Research cache already uses Dukascopy-derived EV data; not wired to Next.js |

## Decision

- **Presentation:** TradingView embeds for calendar, heatmap, cross rates, advanced chart previews.
- **Computation:** Twelve Data when keyed; deterministic stub otherwise for local dev and tests.