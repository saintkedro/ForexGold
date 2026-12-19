# Market Intelligence v2 — Architecture

This document describes how the ForexGold **web dashboard** (`web/`) delivers Market Intelligence, Market Watch, and Practice Trading without touching the Python **research** stack (`research/src/forexgold/`, `research/reports/`).

## Layering

| Layer | Location | Role |
| --- | --- | --- |
| Web dashboard | `web/` — Next.js 15 App Router | Cookie session (`fg_demo`), file-backed `web/src/lib/store.ts` + `web/data/demo-state.json` |
| Practice | `web/src/lib/practice.ts`, presets | Simulated tickets; server quotes for paper marks (indicative) |
| Research (isolated) | `research/src/forexgold/` | Versioned `fg-trend-0.1.0`–`0.5.0` only; **no dashboard signal merge** |
| Market API | `web/src/server/market/` | Provider abstraction, cache, rate limits; `TWELVE_DATA_API_KEY` server-only |

## Display licensing (locked)

- **Visitor-facing charts and cross-rates:** TradingView embeds — **display only**. No DOM scraping, no feeding paper fills or Signal Centre from TV widgets.
- **Twelve Data:** REST (optional WS later) on the server for dev, paper execution marks, and internal aggregation. UI labels: **indicative / not for redistribution** until Venture+ (or equivalent) display approval. No subscription purchase as part of this initiative.
- **Research bars:** Dukascopy/EV cache in `research/data/` — unchanged by v2.

## Data flows

```mermaid
flowchart TB
  subgraph client [Browser]
    MI[Market Intelligence]
    MW[Market Watch]
    PT[Practice Trading]
    TV[TradingView widgets]
    LWC[Lightweight Charts]
  end
  subgraph next [Next.js server]
    API["/api/market/*"]
    SIG[Signal engine]
    ALR[Alert evaluator]
    PAPER[Paper execution]
    CACHE[Quote and bar cache]
  end
  subgraph providers [Providers]
    TD[Twelve Data adapter]
    STUB[Stub adapter]
  end
  TV -->|"display only"| MI
  MW --> API
  LWC --> API
  PT --> PAPER
  PAPER --> API
  API --> CACHE
  CACHE --> TD
  CACHE --> STUB
  SIG --> API
  ALR --> API
```

## Information architecture

1. **Market Intelligence** — overview, lightweight charts + indicators, currency strength, sessions, Signal Centre (informational), TV economic calendar, alerts UI.
2. **Market Watch** — ten instruments, search/sort/favourites (localStorage), freshness badges.
3. **Practice Trading** — virtual account, legacy practice desk, risk, accounts, activity; paper positions fed by indicative server quotes.

## Signal Centre boundary

Dashboard signals live in `web/src/server/signals/` and `web/src/lib/indicators/`. They **must not** import or mirror `research/src/forexgold/strategy.py` rules or backtest outputs.

## Secrets

- `TWELVE_DATA_API_KEY` — environment variable on server only; never in client bundles (see `web/src/lib/secrets.test.ts`).
- No service role keys, broker passwords, or live execution paths in the web app.

## Future

- `Mt5BrokerFeedAdapter` interface stub in `web/src/server/market/providers/` — no EA work in v2.
- Supabase watchlists/alerts when M6 identity is wired; until then file + cookie session remains authoritative for practice.

Cross-reference: [MARKET_DATA_AUDIT.md](./MARKET_DATA_AUDIT.md) (research data only), [MARKET_DATA_PROVIDERS.md](./MARKET_DATA_PROVIDERS.md) (provider evaluation for dashboard feeds).