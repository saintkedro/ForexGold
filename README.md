# ForexGold

ForexGold is an independent, commercially deployable automated trading product for Forex and Gold on MetaTrader 5.

**Status: Milestone 6 — demo dashboard shell.** M3 recorded REVISE for `fg-trend-0.1.0`, `fg-trend-0.2.0`, and `fg-trend-0.3.0`. Do not port these versions to an Expert Advisor. Live trading is not implemented. No Expert Advisor in this repository sends orders. The research reports are not performance claims.

No strategy in this repository is assumed to be profitable. Backtesting and forward testing are mandatory before any live trading milestone.

## Product summary

ForexGold will:

- Run an MT5 Expert Advisor locally (downloadable) and, in a later phase, inside isolated managed MT5 environments.
- Support demo and live accounts. Live trading stays disabled until a separate validation milestone is approved.
- Let subscribers configure strategy and risk parameters.
- Provide a web dashboard for account, license, configuration, and diagnostics.
- Bill subscriptions through Paystack and store application data in Supabase/PostgreSQL.

The Expert Advisor must keep executing and enforcing essential risk protections when the dashboard and cloud API are unreachable.

## Initial instruments

EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD, EURJPY, GBPJPY, and XAUUSD.

Broker symbol suffixes and instrument specifications are first-class. The EA resolves the tradable symbol from the broker's market watch and reads contract size, tick size, tick value, volume step, and stop level at runtime.

## Technology choices

| Area | Choice |
| --- | --- |
| Trade execution | MQL5 Expert Advisor |
| Research and backtesting | Python |
| Web application | Next.js App Router |
| Backend and database | Supabase / PostgreSQL |
| Authentication | Supabase Auth |
| Payments | Paystack |
| Source control | GitHub |

ForexGold does not import, modify, reference, or depend on any other trading assistant codebase or its infrastructure.

## Repository layout (proposed)

Milestone 1 creates these directories as placeholders. Strategy code and order execution are not in them yet.

```text
ForexGold/
├── README.md
├── docs/
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── TRADING_STRATEGY.md
│   ├── RISK_MANAGEMENT.md
│   └── DEVELOPMENT_ROADMAP.md
├── mql5/                  # Expert Advisor and include modules
├── research/              # Python strategy research and backtests
├── web/                   # Next.js dashboard
├── supabase/              # Schema, RLS, edge functions
├── shared/                # Versioned JSON schemas shared by EA, research, and web
└── infra/                 # Cloud MT5 isolation notes and deployment assets
```

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) | Product scope, users, functional and non-functional requirements |
| [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | Planes, modules, interfaces, security, and folder structure |
| [docs/TRADING_STRATEGY.md](docs/TRADING_STRATEGY.md) | Candidate multi-timeframe signal rules and Forex vs Gold parameters |
| [docs/RISK_MANAGEMENT.md](docs/RISK_MANAGEMENT.md) | Position sizing, limits, validation, and fail-safe behavior |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Phased milestones, dependencies, and release acceptance criteria |

## Safety defaults for every later milestone

- Live trading is off unless an explicit input and a valid license entitlement both allow it.
- Every new order requires a stop loss.
- Martingale and grid recovery are excluded.
- The web application does not collect brokerage passwords.
- API secrets and broker credentials are never committed or returned to the browser.

## How milestones are approved

Each roadmap milestone is implemented only after explicit approval. The M3 report is `research/reports/m3-2024-dukascopy.md`. M4 stays closed. The dashboard shell is `web/`, and the database policies are `supabase/migrations/20261217170000_m6_identity.sql`. A new strategy version is still required before any Expert Advisor.

## Disclaimer

ForexGold is trading software. It does not provide investment advice, guaranteed returns, or a representation that any strategy will make money. Forex and Gold trading can result in the loss of capital.
