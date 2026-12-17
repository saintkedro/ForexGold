"""EMA, RSI, MACD, and ATR on completed bars.

Warmup values are None. A value at index i uses only bars 0..i.
"""

from __future__ import annotations


def ema(values: list[float], period: int) -> list[float | None]:
    if period < 1:
        raise ValueError("period must be positive")
    out: list[float | None] = [None] * len(values)
    if len(values) < period:
        return out
    prev = sum(values[:period]) / period
    out[period - 1] = prev
    alpha = 2 / (period + 1)
    for index in range(period, len(values)):
        prev = values[index] * alpha + prev * (1 - alpha)
        out[index] = prev
    return out


def rsi(closes: list[float], period: int) -> list[float | None]:
    if period < 1:
        raise ValueError("period must be positive")
    out: list[float | None] = [None] * len(closes)
    if len(closes) <= period:
        return out
    gains: list[float] = []
    losses: list[float] = []
    for index in range(1, period + 1):
        change = closes[index] - closes[index - 1]
        gains.append(max(change, 0.0))
        losses.append(max(-change, 0.0))
    avg_gain = sum(gains) / period
    avg_loss = sum(losses) / period
    out[period] = _rsi_from_averages(avg_gain, avg_loss)
    for index in range(period + 1, len(closes)):
        change = closes[index] - closes[index - 1]
        avg_gain = (avg_gain * (period - 1) + max(change, 0.0)) / period
        avg_loss = (avg_loss * (period - 1) + max(-change, 0.0)) / period
        out[index] = _rsi_from_averages(avg_gain, avg_loss)
    return out


def macd(
    closes: list[float], fast: int, slow: int, signal: int
) -> tuple[list[float | None], list[float | None], list[float | None]]:
    fast_ema = ema(closes, fast)
    slow_ema = ema(closes, slow)
    line: list[float | None] = [
        None if fast_value is None or slow_value is None else fast_value - slow_value
        for fast_value, slow_value in zip(fast_ema, slow_ema)
    ]
    signal_line: list[float | None] = [None] * len(closes)
    histogram: list[float | None] = [None] * len(closes)
    ready = [index for index, value in enumerate(line) if value is not None]
    if len(ready) < signal:
        return line, signal_line, histogram
    seed = sum(line[index] for index in ready[:signal] if line[index] is not None) / signal
    seed_index = ready[signal - 1]
    signal_line[seed_index] = seed
    histogram[seed_index] = line[seed_index] - seed if line[seed_index] is not None else None
    alpha = 2 / (signal + 1)
    prev = seed
    for index in ready[signal:]:
        value = line[index]
        if value is None:
            continue
        prev = value * alpha + prev * (1 - alpha)
        signal_line[index] = prev
        histogram[index] = value - prev
    return line, signal_line, histogram


def true_ranges(highs: list[float], lows: list[float], closes: list[float]) -> list[float]:
    ranges: list[float] = []
    for index, (high, low) in enumerate(zip(highs, lows)):
        if index == 0:
            ranges.append(high - low)
            continue
        previous_close = closes[index - 1]
        ranges.append(max(high - low, abs(high - previous_close), abs(low - previous_close)))
    return ranges


def atr(highs: list[float], lows: list[float], closes: list[float], period: int) -> list[float | None]:
    if period < 1:
        raise ValueError("period must be positive")
    ranges = true_ranges(highs, lows, closes)
    out: list[float | None] = [None] * len(ranges)
    if len(ranges) < period:
        return out
    prev = sum(ranges[:period]) / period
    out[period - 1] = prev
    for index in range(period, len(ranges)):
        prev = (prev * (period - 1) + ranges[index]) / period
        out[index] = prev
    return out


def _rsi_from_averages(avg_gain: float, avg_loss: float) -> float:
    if avg_loss == 0:
        return 100.0
    relative = avg_gain / avg_loss
    return 100 - (100 / (1 + relative))
