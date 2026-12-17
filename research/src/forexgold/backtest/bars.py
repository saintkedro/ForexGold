"""Resample M15 bids and build closed-bar indicator snapshots."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from forexgold.backtest.dukascopy import QuoteBar
from forexgold.indicators import atr, ema, macd, rsi
from forexgold.strategy import StrategyParameters
from forexgold.types import IndicatorSnapshot


def floor_time(moment: datetime, minutes: int) -> datetime:
    if moment.tzinfo is None:
        raise ValueError("moment must be timezone-aware")
    epoch = int(moment.timestamp())
    size = minutes * 60
    return datetime.fromtimestamp(epoch - (epoch % size), tz=timezone.utc)


def resample(bars: list[QuoteBar], minutes: int) -> list[QuoteBar]:
    grouped: dict[datetime, list[QuoteBar]] = {}
    order: list[datetime] = []
    for bar in bars:
        key = floor_time(bar.open_time, minutes)
        bucket = grouped.get(key)
        if bucket is None:
            grouped[key] = [bar]
            order.append(key)
        else:
            bucket.append(bar)
    out: list[QuoteBar] = []
    for key in order:
        bucket = grouped[key]
        out.append(
            QuoteBar(
                open_time=key,
                bid_open=bucket[0].bid_open,
                bid_high=max(bar.bid_high for bar in bucket),
                bid_low=min(bar.bid_low for bar in bucket),
                bid_close=bucket[-1].bid_close,
                ask_open=bucket[0].ask_open,
                ask_high=max(bar.ask_high for bar in bucket),
                ask_low=min(bar.ask_low for bar in bucket),
                ask_close=bucket[-1].ask_close,
                ticks=sum(bar.ticks for bar in bucket),
            )
        )
    return out


def indicator_frame(bars: list[QuoteBar], parameters: StrategyParameters, timeframe: str) -> list[IndicatorSnapshot | None]:
    closes = [bar.bid_close for bar in bars]
    highs = [bar.bid_high for bar in bars]
    lows = [bar.bid_low for bar in bars]
    ema_fast = ema(closes, parameters.ema_fast_period)
    ema_slow = ema(closes, parameters.ema_slow_period)
    rsi_values = rsi(closes, parameters.rsi_period)
    macd_line, macd_signal, macd_hist = macd(
        closes, parameters.macd_fast, parameters.macd_slow, parameters.macd_signal
    )
    atr_values = atr(highs, lows, closes, parameters.atr_period)
    frame: list[IndicatorSnapshot | None] = []
    for index, bar in enumerate(bars):
        previous_hist = macd_hist[index - 1] if index else None
        values = (
            ema_fast[index],
            ema_slow[index],
            rsi_values[index],
            macd_line[index],
            macd_signal[index],
            macd_hist[index],
            previous_hist,
            atr_values[index],
        )
        if any(value is None for value in values):
            frame.append(None)
            continue
        frame.append(
            IndicatorSnapshot(
                timeframe=timeframe,
                bar_open_time=bar.open_time,
                close=bar.bid_close,
                high=bar.bid_high,
                low=bar.bid_low,
                ema_fast=float(ema_fast[index]),
                ema_slow=float(ema_slow[index]),
                rsi=float(rsi_values[index]),
                macd_main=float(macd_line[index]),
                macd_signal=float(macd_signal[index]),
                macd_hist=float(macd_hist[index]),
                macd_hist_previous=float(previous_hist),
                atr=float(atr_values[index]),
            )
        )
    return frame


def last_closed(opens: list[datetime], duration: timedelta, decision_time: datetime) -> int | None:
    lo = 0
    hi = len(opens) - 1
    found: int | None = None
    while lo <= hi:
        mid = (lo + hi) // 2
        if opens[mid] + duration <= decision_time:
            found = mid
            lo = mid + 1
        else:
            hi = mid - 1
    return found


@dataclass
class Series:
    symbol: str
    bars: list[QuoteBar]
    entry: list[IndicatorSnapshot | None]
    previous: list[IndicatorSnapshot | None]
    higher: list[IndicatorSnapshot | None]
    confirmation: list[IndicatorSnapshot | None]


def prepare(symbol: str, bars: list[QuoteBar], parameters: StrategyParameters) -> Series:
    m15 = indicator_frame(bars, parameters, "M15")
    hourly = resample(bars, 60)
    h4 = resample(bars, 240)
    h1_frame = indicator_frame(hourly, parameters, "H1")
    h4_frame = indicator_frame(h4, parameters, "H4")
    h1_opens = [bar.open_time for bar in hourly]
    h4_opens = [bar.open_time for bar in h4]
    higher: list[IndicatorSnapshot | None] = []
    confirmation: list[IndicatorSnapshot | None] = []
    previous: list[IndicatorSnapshot | None] = []
    for index, bar in enumerate(bars):
        decision_time = bar.close_time
        h4_index = last_closed(h4_opens, timedelta(hours=4), decision_time)
        h1_index = last_closed(h1_opens, timedelta(hours=1), decision_time)
        higher.append(None if h4_index is None else h4_frame[h4_index])
        confirmation.append(None if h1_index is None else h1_frame[h1_index])
        previous.append(m15[index - 1] if index else None)
    return Series(
        symbol=symbol,
        bars=bars,
        entry=m15,
        previous=previous,
        higher=higher,
        confirmation=confirmation,
    )
