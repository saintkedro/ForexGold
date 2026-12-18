# Strategy research audit

This audit reads the frozen research reports and the code that produced them. It does not approve a new strategy, a strategy-tester port, or live trading. A positive or negative book in these tables is not a forecast and is not a marketing claim.

Reports used:

- `research/reports/m3-2024-dukascopy.md` for `fg-trend-0.1.0`
- `research/reports/m3-2024-fg-trend-0.2.0.md`
- `research/reports/m3-2024-fg-trend-0.3.0.md`
- `research/reports/m3-2024-fg-trend-0.4.0.md`
- `research/reports/m3-2024-fg-trend-0.5.0.md`

All five runs use `fg-risk-0.1.0`, a 2024 UTC window, and the same cost model: feed bid/ask, adverse slippage at the full deviation cap on market entries and stop exits, take-profit as a limit, and the declared swap rates. Each isolated book starts at 10,000 USD. The pass rule was fixed before the 0.1.0 run: at least 5,000 M15 bars on every symbol, every close has a stop, at least 100 closes, at least 8 symbols with at least 5 closes, isolated-book profit above 500 USD, and the same sign under the listed perturbations and the stress spread. Anything else is **REVISE**.

The current reports do not contain profit factor, expectancy in currency per trade, or a risk-adjusted ratio. Those figures are not estimated here.

## What each version changed

| Version | Entry and exit, as implemented | What the 2024 trade list shows |
| --- | --- | --- |
| 0.1.0 | H4 regime, H1 confirmation, M15 pullback to the fast EMA, RSI band, rising or falling histogram. Hold until stop or target. | Baseline. |
| 0.2.0 | Same entries. Also exit at the next M15 open when the closed H4 regime no longer agrees. | The isolated table matches 0.1.0 to the cent. The close-reason list has no `regime_exit`. The added exit did not close a trade. |
| 0.3.0 | Same stop and target. The pullback must reach the slow EMA. The 0.2.0 exit stays off. | Trade count falls from 234 to 114. The book becomes more negative. |
| 0.4.0 | Same entries as 0.1.0. A new entry only if the M15 bar opens in UTC from 07:00 to 20:00 (Forex) or 08:00 to 20:00 (Gold). | Trade count falls from 234 to 182. GBPUSD, AUDUSD, and USDCHF isolated results match 0.1.0 to the cent. |
| 0.5.0 | H4 and H1 confirmation stay. The M15 rule is a fresh MACD histogram cross, with price beyond the slow EMA. No pullback, RSI band, or session filter. | Trade count rises to 391. The RSI +2 and RSI −2 books match the frozen book to the cent, which is expected because this entry does not read RSI. |

## Recorded decisions

| Version | Decision | Reasons written in the report |
| --- | --- | --- |
| 0.1.0 | REVISE | USDCAD, NZDUSD, and EURJPY have fewer than 5,000 bars. Six symbols have at least five closes, below eight. Isolated result −409.55 USD is inside the ±500 USD flat band. |
| 0.2.0 | REVISE | Same three reasons as 0.1.0. Isolated result −409.55 USD. |
| 0.3.0 | REVISE | Same three symbols have no bars. Five symbols have at least five closes. Isolated result −1,282.84 USD is negative. |
| 0.4.0 | REVISE | Same three symbols have no bars. Six symbols have at least five closes. Isolated result −800.98 USD is negative. The stress spread flips the sign. |
| 0.5.0 | REVISE | Same three symbols have no bars. Six symbols have at least five closes. Isolated result −1,467.18 USD is negative. The stress spread flips the sign. |

0.1.0 and 0.2.0 did not fail the sign test in the written reasons. The decision rule applies that test only when the absolute book is above 500 USD. Their perturbation table still changes sign: RSI +2 is +200.66 USD and the stress spread is +240.04 USD, against a frozen book of −409.55 USD.

## Isolated books

Net USD is final equity minus 10,000. Closed counts are from the report tables.

| Symbol | 0.1.0 / 0.2.0 net (closes) | 0.3.0 net (closes) | 0.4.0 net (closes) | 0.5.0 net (closes) |
| --- | ---: | ---: | ---: | ---: |
| EURUSD | −424.97 (70) | −469.80 (37) | −492.98 (53) | −791.69 (93) |
| GBPUSD | −990.12 (29) | −776.58 (17) | −990.12 (29) | −628.45 (52) |
| USDJPY | +1,531.64 (66) | +722.83 (29) | +1,107.61 (43) | +9.35 (126) |
| AUDUSD | −111.45 (2) | −55.80 (1) | −111.45 (2) | +135.22 (3) |
| USDCAD | 0.00 (0) | 0.00 (0) | 0.00 (0) | 0.00 (0) |
| USDCHF | +98.47 (6) | −116.07 (2) | +98.47 (6) | −73.92 (12) |
| NZDUSD | 0.00 (0) | 0.00 (0) | 0.00 (0) | 0.00 (0) |
| EURJPY | 0.00 (0) | 0.00 (0) | 0.00 (0) | 0.00 (0) |
| GBPJPY | +163.84 (20) | −26.23 (9) | +16.21 (17) | −193.64 (24) |
| XAUUSD | −676.96 (41) | −561.18 (19) | −428.72 (32) | +75.95 (81) |
| Sum | −409.55 (234) | −1,282.84 (114) | −800.98 (182) | −1,467.18 (391) |

USDJPY is the only symbol with a large positive book in 0.1.0. That gain does not survive the later entry changes as a large gain: 0.5.0 USDJPY is +9.35 USD on 126 closes. GBPUSD is negative in every version. EURUSD is negative in every version.

Max drawdown on the isolated books, from the same tables: GBPUSD reaches 10.00% in 0.1.0, 0.2.0, and 0.4.0. XAUUSD reaches 9.02% in 0.1.0. EURUSD reaches 10.32% in 0.5.0.

## One shared 10,000 USD account

| Version | Closes | Net USD | Max DD % | Signals |
| --- | ---: | ---: | ---: | ---: |
| 0.1.0 and 0.2.0 | 47 | −911.60 | 10.13 | 428 |
| 0.3.0 | 31 | −975.41 | 10.07 | 168 |
| 0.4.0 | 67 | −945.14 | 10.11 | 293 |
| 0.5.0 | 34 | −952.05 | 10.09 | 550 |

The shared account is not the sum of the isolated books. The drawdown lock in `fg-risk-0.1.0` is 10%. Every shared run ends with a reported drawdown just above 10% and far fewer closes than the isolated sum.

## Close reasons

0.1.0 does not list close reasons. 0.2.0 does, and its trade table matches 0.1.0, with no `regime_exit` row.

| Version | Stop | Gap stop | Take-profit | Gap take-profit | Target hits / closes |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.2.0 | 148 | 2 | 83 | 1 | 84 / 234 |
| 0.3.0 | 79 | 1 | 34 | 0 | 34 / 114 |
| 0.4.0 | 120 | 1 | 60 | 1 | 61 / 182 |
| 0.5.0 | 248 | 5 | 138 | 0 | 138 / 391 |

The target is twice the stop distance. A 2:1 bracket needs more than one target for every two stops before costs. The published counts are 84/234, 34/114, 61/182, and 138/391. All four are at or below one third. That is a description of these tables, not a prediction.

## Perturbations and stress

Book PnL USD is the sum of isolated final equity minus 10,000.

| Run | 0.1.0 / 0.2.0 | 0.3.0 | 0.4.0 | 0.5.0 |
| --- | ---: | ---: | ---: | ---: |
| Frozen | −409.55 | −1,282.84 | −800.98 | −1,467.18 |
| RSI +2 | +200.66 | −906.27 | −147.89 | −1,467.18 |
| RSI −2 | +54.42 | −1,214.17 | −674.81 | −1,467.18 |
| Stop ×0.9 | −911.71 | −1,359.92 | −686.31 | −1,863.55 |
| Stop ×1.1 | −980.19 | −995.31 | −819.35 | −514.01 |
| Reward 1.5 | −1,388.79 | −1,278.65 | −1,584.86 | −2,504.73 |
| Reward 2.5 | −452.60 | −926.73 | −112.63 | −2,430.05 |
| Stress spread | +240.04 | −363.28 | +58.99 | +794.22 |

Stress also cuts the close count: 234 to 85 on 0.1.0, 114 to 44 on 0.3.0, 182 to 72 on 0.4.0, and 391 to 166 on 0.5.0.

## Weaknesses the results support

1. The sample rule fails for every version because USDCAD, NZDUSD, and EURJPY have zero M15 bars in these runs.
2. No version puts at least five closes on eight symbols. AUDUSD has 1, 2, or 3 closes. USDCHF has 2 closes in 0.3.0 and 6 in 0.1.0.
3. No isolated sum is above +500 USD. Four of the five versions are negative. 0.1.0 and 0.2.0 are inside the flat band.
4. Where a sign test is applied, 0.4.0 and 0.5.0 fail it because the stress spread turns the book positive. 0.1.0 shows the same sign change in the table, but the written rule did not fail it while the book was inside the flat band.
5. The 0.2.0 exit did not change a fill. Adding an exit that never binds does not address the target-hit counts above.
6. Making the pullback deeper (0.3.0) and replacing the pullback with a MACD cross (0.5.0) both made the isolated sum more negative than 0.1.0.
7. The shared account hits the 10% drawdown region in every version and then stops adding closes. A signal with hundreds of attempts still produces a short shared track.
8. Reward multiples 1.5 and 2.5 were already run. Neither produces a positive book in these four result columns.
9. Profit factor and per-trade expectancy are not in the reports, so this audit does not invent them.

## What this audit does not authorize

These findings do not select a replacement strategy. They do not start Gate 2. Gate 2 here means a strategy-tester port or any order path. Live trading stays off.
