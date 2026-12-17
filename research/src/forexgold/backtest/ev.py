"""Load M15 bid/ask bars published by EV Trading Labs.

Those files are aggregated from Dukascopy ticks. Closed years do not require an account.
The repository stores the cache locally and does not commit it. Use requires attribution.
"""

from __future__ import annotations

import gzip
import json
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

from forexgold.backtest.dukascopy import QuoteBar

EV_SYMBOLS = ("EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCHF", "GBPJPY", "XAUUSD")
EV_URL = "https://evtradelabs.com/api/simulator/data/{symbol}/M15/{year}.json.gz"
EV_SOURCE = (
    "EV Trading Labs M15 bid/ask, aggregated from Dukascopy ticks, "
    "https://evtradelabs.com/data, timezone UTC. Free use with attribution."
)


def cache_path(cache: Path, symbol: str, year: int) -> Path:
    return cache / f"{symbol}-M15-{year}.json.gz"


def ensure_year(cache: Path, symbol: str, year: int) -> Path:
    path = cache_path(cache, symbol, year)
    if path.exists() and path.stat().st_size > 0:
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    url = EV_URL.format(symbol=symbol, year=year)
    request = urllib.request.Request(url, headers={"User-Agent": "ForexGold-research/0.3"})
    with urllib.request.urlopen(request, timeout=60) as response:
        payload = response.read()
    path.write_bytes(payload)
    return path


def parse_records(rows: list[dict]) -> list[QuoteBar]:
    bars: list[QuoteBar] = []
    for row in rows:
        bid_open = float(row["o"])
        ask_open = float(row["ao"])
        if ask_open < bid_open or bid_open <= 0:
            continue
        bars.append(
            QuoteBar(
                open_time=datetime.fromtimestamp(int(row["ts"]), tz=timezone.utc),
                bid_open=bid_open,
                bid_high=float(row["h"]),
                bid_low=float(row["l"]),
                bid_close=float(row["c"]),
                ask_open=ask_open,
                ask_high=float(row["ah"]),
                ask_low=float(row["al"]),
                ask_close=float(row["ac"]),
                ticks=int(float(row.get("v", 0))),
            )
        )
    bars.sort(key=lambda bar: bar.open_time)
    return bars


def load_bars(cache: Path, symbol: str, start: date, end: date) -> list[QuoteBar]:
    bars: list[QuoteBar] = []
    for year in range(start.year, end.year + 1):
        path = ensure_year(cache, symbol, year)
        rows = json.loads(gzip.decompress(path.read_bytes()))
        bars.extend(parse_records(rows))
    return [bar for bar in bars if start <= bar.open_time.date() <= end]
