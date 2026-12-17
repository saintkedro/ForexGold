"""Shared research types. These describe decisions. They do not place orders."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Bar:
    open_time: datetime
    open: float
    high: float
    low: float
    close: float


@dataclass(frozen=True)
class IndicatorSnapshot:
    timeframe: str
    bar_open_time: datetime
    close: float
    high: float
    low: float
    ema_fast: float
    ema_slow: float
    rsi: float
    macd_main: float
    macd_signal: float
    macd_hist: float
    macd_hist_previous: float
    atr: float


@dataclass(frozen=True)
class Reason:
    rule: str
    passed: bool
    detail: str


@dataclass(frozen=True)
class Signal:
    version: str
    logical_symbol: str
    direction: str
    bar_open_time: datetime
    reasons: tuple[Reason, ...]
