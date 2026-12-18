# M3 historical research report

This report tests fg-trend-0.4.0 and fg-risk-0.1.0 on historical bars. It is not evidence that the strategy is profitable, and it is not a marketing claim.

Live trading is not enabled. This file stays out of product and marketing pages.

This version keeps the fg-trend-0.1.0 entries, stop, and target. A new entry is allowed only when the M15 bar opens inside the profile session, measured in UTC: Forex 07:00–20:00, Gold 08:00–20:00. The 20:00 bar is outside the window. An open trade still exits at its stop or target. Parameters were not searched.

## Decision rule

The rule was fixed in code before the 2024 run. Continue to M4 only when all of these hold:

- Every symbol has at least 5000 M15 bars, a named source, and timezone UTC.
- Every closed trade has a stop.
- Isolated runs close at least 100 trades, and at least 8 symbols close at least 5.
- The sum of isolated profits is above 500 USD (0.5% of the ten separate 10,000 USD accounts).
- RSI shifts of +2 and -2, stop-multiple shifts of 10%, and reward multiples 1.5 and 2.5 keep that sign.
- A stress that adds 0.5 pip on FX and 0.10 on Gold keeps that sign.

Anything else is REVISE: do not start the M4 Expert Advisor port on `fg-trend-0.4.0`.
CONTINUE_TO_M4 only authorizes a strategy-tester port of this same version. It does not enable live trading.

## Outcome

**REVISE**

- Fewer than 5000 M15 bars: USDCAD, NZDUSD, EURJPY.
- 6 symbols have at least 5 closes, below 8.
- Isolated book result is negative under the stated costs.
- Adding the stress spread flips the sign of the book result.

## Data

- Window: 2024-01-01 to 2024-12-31 UTC
- Timezone: UTC. Broker day is the UTC date. H4 bars are built here on 00:00, 04:00, 08:00, 12:00, 16:00, 20:00 UTC.
- Cached vendor files stay under `research/data/` and are not committed.

| Symbol | M15 bars | Source | SHA-256 |
| --- | ---: | --- | --- |
| EURUSD | 24987 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `ae4c2e71e0e40974fbc7a277c908de4e3245e0eaf5a7205d732fb111a4b8d461` |
| GBPUSD | 24979 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `3753d65e30bb875752263c42413e19137b8fbbe41a3d9a643f60240ca25070c1` |
| USDJPY | 24996 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `39085143ed9ee5a95acb105c81f5cedfa77da4b84f7e7990aaa339efbc0d4a10` |
| AUDUSD | 24976 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `90a40039d39cb7341caa4930d07202062373a73ac728bc72635b236c0928d816` |
| USDCAD | 0 | No M15 file. The Dukascopy tick host answered once, then returned HTTP 503, so a full-year download was not completed. | `` |
| USDCHF | 24972 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `99d9360c97d32e82fe449b04c02c1c6700548ef9dc9e8abc87b77754303038d5` |
| NZDUSD | 0 | No M15 file. The Dukascopy tick host answered once, then returned HTTP 503, so a full-year download was not completed. | `` |
| EURJPY | 0 | No M15 file. The Dukascopy tick host answered once, then returned HTTP 503, so a full-year download was not completed. | `` |
| GBPJPY | 24995 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `e205c778562f9f202dc80c65c57a7cb1c229f66e1c5279fa6c35752b941e5861` |
| XAUUSD | 23733 | EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, https://evtradelabs.com/data, timezone UTC. Free use with attribution. | `3ba26e2edc365f2199bdb7d649d85c2ef43e248a37ebd792a3af0b7471529886` |

## Costs

```json
{
  "account_currency": "USD",
  "start_equity": 10000.0,
  "commission_per_side": 0.0,
  "spread": "Dukascopy bid/ask at the bar. No spread floor on the base run.",
  "slippage": "Full fg-risk-0.1.0 deviation cap, adverse, on market entries and stop exits. Take-profit is a limit.",
  "swap": "contract * price * (base_rate - quote_rate) / 365, converted to USD. Wednesday times three.",
  "swap_rates": {
    "USD": 0.05,
    "EUR": 0.035,
    "GBP": 0.048,
    "JPY": 0.001,
    "AUD": 0.043,
    "CAD": 0.045,
    "CHF": 0.012,
    "NZD": 0.048,
    "XAU": 0.0
  },
  "stress_spread_extra": {
    "EURUSD": 5e-05,
    "GBPUSD": 5e-05,
    "USDJPY": 0.005,
    "AUDUSD": 5e-05,
    "USDCAD": 5e-05,
    "USDCHF": 5e-05,
    "NZDUSD": 5e-05,
    "EURJPY": 0.005,
    "GBPJPY": 0.005,
    "XAUUSD": 0.1
  },
  "contracts": {
    "EURUSD": 100000.0,
    "GBPUSD": 100000.0,
    "USDJPY": 100000.0,
    "AUDUSD": 100000.0,
    "USDCAD": 100000.0,
    "USDCHF": 100000.0,
    "NZDUSD": 100000.0,
    "EURJPY": 100000.0,
    "GBPJPY": 100000.0,
    "XAUUSD": 100.0
  },
  "intrabar": "If stop and take-profit are both inside the bar, the stop fills. A gap through the stop fills at the open plus adverse slippage.",
  "signal_timing": "Signal on the closed M15 bar. Fill at the next M15 open of that symbol, including across the weekend.",
  "indicators": "Bid prices. H1 and H4 are resampled on the UTC grid from those M15 bids.",
  "source": {
    "provider": "Dukascopy Bank SA",
    "dataset": "Historical hourly tick files, aggregated here to M15 bid and ask OHLC",
    "url_pattern": "https://datafeed.dukascopy.com/datafeed/{symbol}/{year}/{month0}/{day}/{hour}h_ticks.bi5",
    "timezone": "UTC",
    "month_index": "January is 00",
    "hours_requested": "Monday-Friday all hours; Sunday 21:00-23:00 UTC; Saturday not requested",
    "h4_grid": "00:00, 04:00, 08:00, 12:00, 16:00, 20:00 UTC",
    "broker_day": "UTC calendar date",
    "rollover": "21:00 UTC, Wednesday counted three times, Saturday and Sunday boundaries not charged",
    "raw_files": "Cached under research/data and not committed"
  }
}
```

### Isolated frozen runs

| Book | Closed | Net USD | Max DD % | Signals | Open at end | Final equity |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EURUSD | 53 | -492.98 | 6.91 | 62 | 0 | 9507.02 |
| GBPUSD | 29 | -990.12 | 10.00 | 51 | 0 | 9009.88 |
| USDJPY | 43 | 1107.61 | 2.53 | 49 | 0 | 11107.61 |
| AUDUSD | 2 | -111.45 | 1.11 | 2 | 0 | 9888.55 |
| USDCAD | 0 | 0.00 | 0.00 | 0 | 0 | 10000.00 |
| USDCHF | 6 | 98.47 | 1.82 | 7 | 0 | 10098.47 |
| NZDUSD | 0 | 0.00 | 0.00 | 0 | 0 | 10000.00 |
| EURJPY | 0 | 0.00 | 0.00 | 0 | 0 | 10000.00 |
| GBPJPY | 17 | 16.21 | 2.56 | 21 | 0 | 10016.21 |
| XAUUSD | 32 | -428.72 | 7.12 | 42 | 0 | 9571.28 |

Close reasons on the isolated books:

- gap_stop: 1
- gap_take_profit: 1
- stop: 120
- take_profit: 60

### Combined account

### One shared 10,000 USD account

| Book | Closed | Net USD | Max DD % | Signals | Open at end | Final equity |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| book | 67 | -945.14 | 10.11 | 293 | 0 | 9054.86 |

## Perturbations

Each column is the sum of isolated final equity minus 10,000 USD.

| Run | Book PnL USD | Closed trades |
| --- | ---: | ---: |
| frozen | -800.98 | 182 |
| rsi+2 | -147.89 | 194 |
| rsi-2 | -674.81 | 174 |
| sl*0.9 | -686.31 | 199 |
| sl*1.1 | -819.35 | 181 |
| reward1.5 | -1584.86 | 201 |
| reward2.5 | -112.63 | 190 |
| stress spread | 58.99 | 72 |

## What this does not say

A positive or negative book does not establish a future return. Spread, slippage, and swap are assumptions.
Gap fills can lose more than the stop distance. Parameter knobs were not searched for a better version.
