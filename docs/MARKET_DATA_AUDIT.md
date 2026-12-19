# Market data audit

This note describes the bars the 2024 research runs actually loaded. It is not a broker feed and it does not add a new dataset. Cached files live under `research/data/ev/` and are not committed. Hashes below were recomputed from those files on 18 December 2026 and match the hashes in `research/reports/m3-2024-dukascopy.md`.

## What the harness can load

The symbol list in `research/src/forexgold/backtest/costs.py` is EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD, EURJPY, GBPJPY, and XAUUSD.

The only native series the loader stores is M15 bid and ask. H1 and H4 are resampled in `research/src/forexgold/backtest/bars.py` from those M15 bids onto a UTC grid. There is no separate H1 or H4 file, and there is no tick cache in `research/data/`.

The EV catalogue in `research/src/forexgold/backtest/ev.py` is EURUSD, GBPUSD, USDJPY, AUDUSD, USDCHF, GBPJPY, and XAUUSD. The URL pattern is `https://evtradelabs.com/api/simulator/data/{symbol}/M15/{year}.json.gz`. The reports attribute those files to EV Trading Labs, aggregated from Dukascopy ticks, UTC, free use with attribution.

Symbols outside that tuple are left to Dukascopy hourly tick files. The 2024 reports record zero bars for those symbols and this source note: the Dukascopy tick host answered once, then returned HTTP 503, so a full-year download was not completed.

## Coverage of the cache

| File | Rows | First bar UTC | Last bar UTC | SHA-256 |
| --- | ---: | --- | --- | --- |
| EURUSD-M15-2024.json.gz | 24,987 | 2024-01-01 22:00 | 2024-12-31 21:45 | `ae4c2e71e0e40974fbc7a277c908de4e3245e0eaf5a7205d732fb111a4b8d461` |
| GBPUSD-M15-2024.json.gz | 24,979 | 2024-01-01 22:00 | 2024-12-31 21:45 | `3753d65e30bb875752263c42413e19137b8fbbe41a3d9a643f60240ca25070c1` |
| USDJPY-M15-2024.json.gz | 24,996 | 2024-01-01 22:00 | 2024-12-31 21:45 | `39085143ed9ee5a95acb105c81f5cedfa77da4b84f7e7990aaa339efbc0d4a10` |
| AUDUSD-M15-2024.json.gz | 24,976 | 2024-01-01 22:00 | 2024-12-31 21:45 | `90a40039d39cb7341caa4930d07202062373a73ac728bc72635b236c0928d816` |
| USDCHF-M15-2024.json.gz | 24,972 | 2024-01-01 22:00 | 2024-12-31 21:45 | `99d9360c97d32e82fe449b04c02c1c6700548ef9dc9e8abc87b77754303038d5` |
| GBPJPY-M15-2024.json.gz | 24,995 | 2024-01-01 22:00 | 2024-12-31 21:45 | `e205c778562f9f202dc80c65c57a7cb1c229f66e1c5279fa6c35752b941e5861` |
| XAUUSD-M15-2024.json.gz | 23,733 | 2024-01-01 23:00 | 2024-12-31 21:45 | `3ba26e2edc365f2199bdb7d649d85c2ef43e248a37ebd792a3af0b7471529886` |

No other year is in the cache. USDCAD, NZDUSD, and EURJPY have no file.

## Quality checks run on the seven files

For each file, timestamps were unique. Duplicate timestamps: 0. Ask open below bid open, or a non-positive bid open: 0. High below low: 0. Open or close outside the high-low range: 0.

A regular M15 step is 900 seconds. Other gaps:

| File | Gaps other than 900 seconds | Gaps of at least 40 hours | Most common other gap |
| --- | ---: | ---: | --- |
| EURUSD | 56 | 52 | 173,700 seconds, 50 times |
| GBPUSD | 54 | 52 | 173,700 seconds, 50 times |
| USDJPY | 54 | 52 | 173,700 seconds, 50 times |
| AUDUSD | 55 | 52 | 173,700 seconds, 50 times |
| USDCHF | 55 | 52 | 173,700 seconds, 50 times |
| GBPJPY | 54 | 52 | 173,700 seconds, 47 times |
| XAUUSD | 259 | 52 | 4,500 seconds, 198 times |

173,700 seconds is 48 hours and 15 minutes, the step from a Friday 21:45 bar to a Sunday 22:00 bar. Fifty-two such gaps match a year of weekends. They are market closures, not missing random candles.

EURUSD gaps shorter than 40 hours fall on 25 December 2024: 21:45 to 00:00 (8,100 seconds), 02:00 to 02:30 (1,800 seconds), 03:45 to 05:00 (4,500 seconds), and 07:45 to 22:00 (51,300 seconds). The other FX files each show a handful of non-weekend jumps of the same kind. This audit did not build a holiday calendar beyond that EURUSD list.

XAUUSD starts one hour later than the FX files on 1 January 2024. It also has 198 gaps of 4,500 seconds (75 minutes between bar opens, which is four missing 15-minute slots). Those gaps resume at 22:00 UTC (131 times) or 23:00 UTC (67 times). That pattern is not present in the FX files. The research reports still run Gold through the same session logic as a filter only in 0.4.0; they do not insert a daily Gold break as a rule.

`parse_records` drops a row when ask open is below bid open or bid open is not positive. None of the cached rows were in that state, so the row counts above are the counts the backtest loaded, matching the report tables.

## The three missing symbols

On 18 December 2026 a HEAD request to the EV URL for 2024 returned HTTP 404 for USDCAD, NZDUSD, and EURJPY. The code tuple already excludes them. The reports therefore show 0 bars, 0 signals, and a flat 10,000 USD isolated book. That zero is an empty file, not a tested market.

The pass rule needs 5,000 M15 bars on every one of the ten symbols and at least five closes on at least eight symbols. With three symbols empty, every version fails that rule even if the other seven were profitable. The seven-symbol books are still negative or flat, so filling the three files would not by itself turn these five versions into a pass.

## Requirements before another research run

Each new symbol-year must be a M15 bid and ask series, UTC, with columns equivalent to `ts`, `o`, `h`, `l`, `c`, `ao`, `ah`, `al`, `ac`. One file per symbol per year. The acquisition note must name the provider, the URL or file, the timezone, and the license. Attribution required by the provider stays in the report.

Validation before a file is accepted:

1. SHA-256 of the compressed file is stored in the report.
2. Timestamp count equals the unique timestamp count.
3. Every bar has ask open greater than or equal to bid open, and bid open greater than zero.
4. High is at least low, and open and close sit inside that range, on both bid and ask.
5. Median bid is inside the price band already coded for that symbol in `PRICE_BAND`.
6. Gaps other than 900 seconds are listed. Weekend gaps near 48 hours are expected. Any other gap is written out with its start and end time.
7. The file covers the declared window. A 2024 FX file in this cache begins on 1 January at 22:00 UTC and ends on 31 December at 21:45 UTC. A new file that starts later or ends earlier must say so.
8. The same checks are repeated for every year the protocol requires, not only 2024.

Reproducible steps, without choosing a vendor the host does not serve:

1. Request `EV_URL` for the symbol and year. On 404, do not substitute an H1 file. The earlier Dukascopy M15 candle path is not a native file; M1 and tick hours returned HTTP 503 under a full-year pull.
2. If a different provider is used, store the raw file under `research/data/`, keep it out of git, and record the license in the report.
3. Run the eight checks above and refuse the file if the price band or the bid/ask order fails.
4. Only then add the symbol to the loader tuple and rerun. A rerun of 0.1.0 through 0.5.0 on new bars is a reproduction, not a new strategy.

No year other than 2024 is on disk. A test on 2022 or 2023 cannot start until those files pass the same checks.

## Dashboard feeds (cross-reference)

Visitor-facing charts in the Next.js app use **TradingView embeds** (display only). Server-side quotes and bars for Market Watch, charts, paper marks, and alerts are documented in [MARKET_DATA_PROVIDERS.md](./MARKET_DATA_PROVIDERS.md) and [MARKET_INTELLIGENCE_ARCHITECTURE.md](./MARKET_INTELLIGENCE_ARCHITECTURE.md). That path does **not** change this research cache or EV/Dukascopy conclusions.
