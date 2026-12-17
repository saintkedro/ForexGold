"""Download Dukascopy hourly ticks and fold them into M15 bid/ask bars.

Raw tick files are not kept. The cache is one CSV per symbol per day.
"""

from __future__ import annotations

import lzma
import struct
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from forexgold.backtest.costs import PRICE_BAND, PRICE_SCALE

TICK = struct.Struct(">IIIff")
URL = "https://datafeed.dukascopy.com/datafeed/{symbol}/{year}/{month0:02d}/{day:02d}/{hour:02d}h_ticks.bi5"
HEADER = "open_time,bid_open,bid_high,bid_low,bid_close,ask_open,ask_high,ask_low,ask_close,ticks"


@dataclass(frozen=True)
class QuoteBar:
    open_time: datetime
    bid_open: float
    bid_high: float
    bid_low: float
    bid_close: float
    ask_open: float
    ask_high: float
    ask_low: float
    ask_close: float
    ticks: int = 0

    @property
    def close_time(self) -> datetime:
        return self.open_time + timedelta(minutes=15)


def hours_for(day: date) -> range:
    if day.weekday() == 5:
        return range(0)
    if day.weekday() == 6:
        return range(21, 24)
    return range(24)


def aggregate_hour(blob: bytes, hour_start: datetime, scale: float) -> list[QuoteBar]:
    if hour_start.tzinfo is None:
        raise ValueError("hour_start must be timezone-aware")
    count = len(blob) // TICK.size
    buckets: dict[datetime, list[float]] = {}
    for index in range(count):
        millis, ask_raw, bid_raw, _ask_vol, _bid_vol = TICK.unpack_from(blob, index * TICK.size)
        if ask_raw <= 0 or bid_raw <= 0:
            continue
        ask = ask_raw * scale
        bid = bid_raw * scale
        if ask < bid:
            continue
        bucket = hour_start + timedelta(milliseconds=(millis // 900_000) * 900_000)
        state = buckets.get(bucket)
        if state is None:
            buckets[bucket] = [bid, bid, bid, bid, ask, ask, ask, ask, 1.0]
            continue
        state[1] = max(state[1], bid)
        state[2] = min(state[2], bid)
        state[3] = bid
        state[5] = max(state[5], ask)
        state[6] = min(state[6], ask)
        state[7] = ask
        state[8] += 1.0
    bars: list[QuoteBar] = []
    for open_time in sorted(buckets):
        bid_o, bid_h, bid_l, bid_c, ask_o, ask_h, ask_l, ask_c, ticks = buckets[open_time]
        bars.append(
            QuoteBar(
                open_time=open_time,
                bid_open=bid_o,
                bid_high=bid_h,
                bid_low=bid_l,
                bid_close=bid_c,
                ask_open=ask_o,
                ask_high=ask_h,
                ask_low=ask_l,
                ask_close=ask_c,
                ticks=int(ticks),
            )
        )
    return bars


def fetch_hour(symbol: str, hour_start: datetime, attempts: int = 5) -> list[QuoteBar]:
    url = URL.format(
        symbol=symbol,
        year=hour_start.year,
        month0=hour_start.month - 1,
        day=hour_start.day,
        hour=hour_start.hour,
    )
    request = urllib.request.Request(url, headers={"User-Agent": "ForexGold-research/0.3"})
    delay = 1.0
    last_error: Exception | None = None
    for _ in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                payload = response.read()
            if not payload:
                return []
            return aggregate_hour(lzma.decompress(payload), hour_start, PRICE_SCALE[symbol])
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return []
            last_error = error
        except (urllib.error.URLError, TimeoutError, lzma.LZMAError, OSError) as error:
            last_error = error
        time.sleep(delay)
        delay = min(delay * 2, 16.0)
    raise RuntimeError(f"Failed to fetch {url}") from last_error


def day_path(cache: Path, symbol: str, day: date) -> Path:
    return cache / symbol / f"{day.isoformat()}.csv"


def write_day(path: Path, bars: list[QuoteBar]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [HEADER]
    for bar in bars:
        lines.append(
            ",".join(
                [
                    bar.open_time.isoformat(),
                    f"{bar.bid_open:.10f}",
                    f"{bar.bid_high:.10f}",
                    f"{bar.bid_low:.10f}",
                    f"{bar.bid_close:.10f}",
                    f"{bar.ask_open:.10f}",
                    f"{bar.ask_high:.10f}",
                    f"{bar.ask_low:.10f}",
                    f"{bar.ask_close:.10f}",
                    str(bar.ticks),
                ]
            )
        )
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def read_day(path: Path) -> list[QuoteBar]:
    if not path.exists():
        return []
    rows = path.read_text(encoding="utf-8").splitlines()
    bars: list[QuoteBar] = []
    for line in rows[1:]:
        if not line.strip():
            continue
        parts = line.split(",")
        bars.append(
            QuoteBar(
                open_time=datetime.fromisoformat(parts[0]),
                bid_open=float(parts[1]),
                bid_high=float(parts[2]),
                bid_low=float(parts[3]),
                bid_close=float(parts[4]),
                ask_open=float(parts[5]),
                ask_high=float(parts[6]),
                ask_low=float(parts[7]),
                ask_close=float(parts[8]),
                ticks=int(parts[9]),
            )
        )
    return bars


def ensure_day(cache: Path, symbol: str, day: date) -> list[QuoteBar]:
    path = day_path(cache, symbol, day)
    if path.exists():
        return read_day(path)
    bars: list[QuoteBar] = []
    for hour in hours_for(day):
        hour_start = datetime(day.year, day.month, day.day, hour, tzinfo=timezone.utc)
        bars.extend(fetch_hour(symbol, hour_start))
    bars.sort(key=lambda bar: bar.open_time)
    write_day(path, bars)
    return bars


def load_symbol(cache: Path, symbol: str, start: date, end: date) -> list[QuoteBar]:
    bars: list[QuoteBar] = []
    day = start
    while day <= end:
        bars.extend(read_day(day_path(cache, symbol, day)))
        day += timedelta(days=1)
    bars.sort(key=lambda bar: bar.open_time)
    return bars


def median_bid(bars: list[QuoteBar]) -> float | None:
    if not bars:
        return None
    closes = sorted(bar.bid_close for bar in bars)
    return closes[len(closes) // 2]


def price_scale_ok(symbol: str, bars: list[QuoteBar]) -> bool:
    middle = median_bid(bars)
    if middle is None:
        return False
    low, high = PRICE_BAND[symbol]
    return low <= middle <= high
