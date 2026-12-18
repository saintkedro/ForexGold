# Strategy validation protocol

This protocol is a proposal for human review. It is not yet an approval to run a new strategy, to port one to a tester, or to enable live trading. `fg-trend-0.1.0` through `fg-trend-0.5.0` stay **REVISE**.

The existing 2024 rule remains the record of those five runs. It is not a sufficient rule for the next candidate. Those five versions were accepted or rejected on the same 2024 window after the results were known, the reports do not contain profit factor or expectancy, and an RSI shift does nothing when the entry does not read RSI. A later pass on 2024 alone would be a judgment on data that already shaped the research.

## Roles of each year

| Sample | Year | Role |
| --- | --- | --- |
| Diagnosis | 2024 | Already used. It may be reproduced. It is not the out-of-sample year for the next rule set. |
| In-sample | 2022 | The only year a new, pre-registered rule set may be inspected while the rules are still being frozen. |
| Walk-forward | Inside 2022 | Three consecutive four-month blocks. Rules stay frozen. No refit between blocks. |
| Out-of-sample | 2023 | Locked. One run after the rules and this protocol are accepted. No second pass that changes a rule because of this year. |

2022 and 2023 are not in the cache. No new candidate run starts until M15 bid/ask files for all ten symbols pass `docs/MARKET_DATA_AUDIT.md` for both years. If a file cannot be obtained, the candidate does not skip that symbol. The run waits.

## What is frozen before the first 2022 bar is read

The written rule set names the version, every comparison, and every numeric threshold. It states one change from the previous version. It does not include a search over RSI bands, stop multiples, or reward multiples. Perturbations are reported after the frozen run. They are not used to pick a new frozen value.

Costs stay the `fg-risk-0.1.0` model already in the reports: feed bid/ask, adverse slippage at the full deviation cap on market entries and stop exits, take-profit as a limit, and the declared swap rates. The stress spread already coded (0.5 pip on FX quotes, 0.005 on JPY pairs, 0.10 on Gold) is a required sensitivity, not a new spread to tune.

## Metrics the next report must compute

The current reports already store closes, net USD, max drawdown percent, signal count, and close reason. The next report adds, for the isolated sum and for the shared 10,000 USD account, separately for 2022, for each 2022 block, and for 2023:

| Metric | Definition used here |
| --- | --- |
| Trade frequency | Closed trades in the sample. |
| Expectancy | Sum of closed-trade net USD, including swap, divided by the number of closes. |
| Profit factor | Sum of winning close nets divided by the absolute sum of losing close nets. A sample with no losing close has no profit factor and fails. |
| Maximum drawdown | Peak-to-trough equity drawdown, percent, as the engine already records. |
| Target share | Closes whose reason is `take_profit` or `gap_take_profit`, divided by all closes. |
| Slippage result | The same frozen rules with the stress spread added. |
| Symbol count | Symbols with at least five closes. |

These definitions are fixed here so they are not chosen after seeing 2023.

## Acceptance

A candidate is eligible for a later tester discussion only when every line below is true. Eligibility is not a profitability claim and is not permission to send an order.

1. All ten symbols have at least 5,000 M15 bars in 2022 and in 2023, a named source, a stored hash, and UTC timestamps.
2. Every closed trade in both years has a stop.
3. In-sample 2022 and out-of-sample 2023 each have at least 100 closes on the isolated books.
4. At least eight symbols have at least five closes in 2022 and again in 2023.
5. Isolated expectancy is positive in 2022 and positive in 2023.
6. Profit factor is at least 1.2 in 2022 and at least 1.2 in 2023.
7. At least eight symbols have positive expectancy in 2023. One symbol's gain does not carry the book. USDJPY did that in the 0.1.0 table and the book still failed.
8. The shared 10,000 USD account does not finish 2022 or 2023 in the drawdown lock. The published 2024 shared runs all reported drawdown just above 10%.
9. Each of the three 2022 blocks has positive expectancy. A block may not be dropped after it prints.
10. The stress-spread run has the same sign as the frozen run in 2022 and in 2023, and the absolute stress result is still outside the old flat band of 500 USD.
11. The 2024 reproduction is published beside the 2022 and 2023 tables. A pass does not depend on 2024 being positive. A 2024 sign that disagrees with 2023 is recorded as a failed confirmation, and the candidate stays **REVISE**.

Missing any line is **REVISE**. There is no partial pass and no retune on 2023.

## What a pass would allow

A pass would allow a human to consider a strategy-tester port of that exact version. It would not enable live trading, would not connect a broker, and would not change the practice site's risk ceilings. The existing five versions do not meet this protocol and are not rerun as if they were new candidates.
