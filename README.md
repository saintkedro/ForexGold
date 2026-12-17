# ForexGold

ForexGold is an independent, commercially deployable automated trading product for Forex and Gold on MetaTrader 5.

**Status: Phase 1 — architecture and technical planning.** This repository currently contains the planning documents for human review. Trading logic, live order execution, and performance claims are out of scope until each later milestone is approved.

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

Implementation directories are part of the architecture proposal. They are not created in this milestone.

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

Each roadmap milestone is implemented only after explicit approval. Phase 1 ends when these documents are accepted or revised. The next step is Milestone 0 review, described in the roadmap.

## Disclaimer

ForexGold is trading software. It does not provide investment advice, guaranteed returns, or a representation that any strategy will make money. Forex and Gold trading can result in the loss of capital.
