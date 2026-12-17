"""Declared M3 cost and contract assumptions.

These are research choices so a later run can be compared. They are not a live
broker schedule and they are not a forecast.
"""

from __future__ import annotations

from forexgold.risk import RiskProfile

DISCLAIMER = (
    "This report tests fg-trend-0.1.0 and fg-risk-0.1.0 on historical bars. "
    "It is not evidence that the strategy is profitable, and it is not a marketing claim."
)

SYMBOLS: tuple[str, ...] = (
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "AUDUSD",
    "USDCAD",
    "USDCHF",
    "NZDUSD",
    "EURJPY",
    "GBPJPY",
    "XAUUSD",
)

# Dukascopy tick integers convert with price = raw * scale.
PRICE_SCALE: dict[str, float] = {
    "EURUSD": 1e-5,
    "GBPUSD": 1e-5,
    "USDJPY": 1e-3,
    "AUDUSD": 1e-5,
    "USDCAD": 1e-5,
    "USDCHF": 1e-5,
    "NZDUSD": 1e-5,
    "EURJPY": 1e-3,
    "GBPJPY": 1e-3,
    "XAUUSD": 1e-3,
}

# Sanity window for a 2024 median price. A miss means the scale is wrong.
PRICE_BAND: dict[str, tuple[float, float]] = {
    "EURUSD": (0.8, 1.5),
    "GBPUSD": (1.0, 1.7),
    "USDJPY": (100.0, 200.0),
    "AUDUSD": (0.5, 0.9),
    "USDCAD": (1.1, 1.6),
    "USDCHF": (0.7, 1.2),
    "NZDUSD": (0.45, 0.85),
    "EURJPY": (120.0, 200.0),
    "GBPJPY": (150.0, 230.0),
    "XAUUSD": (1500.0, 3500.0),
}

# Annual interest rates used only for the overnight swap formula.
# Chosen as round 2024-like policy rates, not a curve and not a broker swap table.
SWAP_RATES: dict[str, float] = {
    "USD": 0.050,
    "EUR": 0.035,
    "GBP": 0.048,
    "JPY": 0.001,
    "AUD": 0.043,
    "CAD": 0.045,
    "CHF": 0.012,
    "NZD": 0.048,
    "XAU": 0.000,
}

PAIR: dict[str, tuple[str, str]] = {
    "EURUSD": ("EUR", "USD"),
    "GBPUSD": ("GBP", "USD"),
    "USDJPY": ("USD", "JPY"),
    "AUDUSD": ("AUD", "USD"),
    "USDCAD": ("USD", "CAD"),
    "USDCHF": ("USD", "CHF"),
    "NZDUSD": ("NZD", "USD"),
    "EURJPY": ("EUR", "JPY"),
    "GBPJPY": ("GBP", "JPY"),
    "XAUUSD": ("XAU", "USD"),
}

# Additive spread used only in the cost-stress rerun, in price units (0.5 pip FX, 0.10 gold).
STRESS_SPREAD_EXTRA: dict[str, float] = {
    "EURUSD": 0.00005,
    "GBPUSD": 0.00005,
    "USDJPY": 0.005,
    "AUDUSD": 0.00005,
    "USDCAD": 0.00005,
    "USDCHF": 0.00005,
    "NZDUSD": 0.00005,
    "EURJPY": 0.005,
    "GBPJPY": 0.005,
    "XAUUSD": 0.10,
}

START_EQUITY = 10_000.0
LOGIN = "m3-research"
MIN_CLOSED_TRADES = 100
MIN_ACTIVE_SYMBOLS = 8
MIN_TRADES_PER_SYMBOL = 5
MIN_BARS = 5_000
# 0.5% of one isolated 10_000 account, applied to the sum across symbols.
MATERIAL_PNL = START_EQUITY * 0.005 * len(SYMBOLS)
SOURCE = {
    "provider": "Dukascopy Bank SA",
    "dataset": "Historical hourly tick files, aggregated here to M15 bid and ask OHLC",
    "url_pattern": (
        "https://datafeed.dukascopy.com/datafeed/{symbol}/{year}/{month0}/{day}/{hour}h_ticks.bi5"
    ),
    "timezone": "UTC",
    "month_index": "January is 00",
    "hours_requested": "Monday-Friday all hours; Sunday 21:00-23:00 UTC; Saturday not requested",
    "h4_grid": "00:00, 04:00, 08:00, 12:00, 16:00, 20:00 UTC",
    "broker_day": "UTC calendar date",
    "rollover": "21:00 UTC, Wednesday counted three times, Saturday and Sunday boundaries not charged",
    "raw_files": "Cached under research/data and not committed",
}


class SymbolSpecTemplate:
    def __init__(
        self,
        point: float,
        digits: int,
        tick_size: float,
        contract: float,
        volume_min: float = 0.01,
        volume_step: float = 0.01,
        volume_max: float = 50.0,
    ) -> None:
        self.point = point
        self.digits = digits
        self.tick_size = tick_size
        self.contract = contract
        self.volume_min = volume_min
        self.volume_step = volume_step
        self.volume_max = volume_max


def _fx(point: float, digits: int) -> SymbolSpecTemplate:
    return SymbolSpecTemplate(point=point, digits=digits, tick_size=point, contract=100_000.0)


SPECS: dict[str, SymbolSpecTemplate] = {
    "EURUSD": _fx(0.00001, 5),
    "GBPUSD": _fx(0.00001, 5),
    "AUDUSD": _fx(0.00001, 5),
    "NZDUSD": _fx(0.00001, 5),
    "USDCAD": _fx(0.00001, 5),
    "USDCHF": _fx(0.00001, 5),
    "USDJPY": _fx(0.001, 3),
    "EURJPY": _fx(0.001, 3),
    "GBPJPY": _fx(0.001, 3),
    # 100 oz. A 0.01 move is 1.00 account currency per 1.0 lot. Point matches a 2-digit gold quote.
    "XAUUSD": SymbolSpecTemplate(point=0.01, digits=2, tick_size=0.01, contract=100.0),
}


def needs_usdjpy(symbol: str) -> bool:
    quote = PAIR[symbol][1]
    return quote == "JPY"


def slippage_price(symbol: str, risk: RiskProfile) -> float:
    spec = SPECS[symbol]
    points = risk.max_deviation_points_gold if symbol == "XAUUSD" else risk.max_deviation_points_forex
    return points * spec.point


def tick_value_usd(symbol: str, price: float, usdjpy: float | None) -> float | None:
    """Account-currency value of one tick at 1.0 lot. USD account."""
    spec = SPECS[symbol]
    quote = PAIR[symbol][1]
    if price <= 0 or spec.tick_size <= 0:
        return None
    if quote == "USD":
        return spec.tick_size * spec.contract
    if quote == "JPY":
        if usdjpy is None or usdjpy <= 0:
            return None
        return spec.tick_size * spec.contract / usdjpy
    if quote in {"CAD", "CHF"}:
        return spec.tick_size * spec.contract / price
    return None


def swap_usd(symbol: str, price: float, usdjpy: float | None, *, long: bool, nights: int) -> float:
    """Interest differential for `nights` on 1.0 lot. Positive is a credit."""
    if nights == 0 or price <= 0:
        return 0.0
    base, quote = PAIR[symbol]
    diff = SWAP_RATES[base] - SWAP_RATES[quote]
    if not long:
        diff = -diff
    quote_amount = SPECS[symbol].contract * price * diff / 365.0 * nights
    return _quote_to_usd(symbol, quote_amount, price, usdjpy)


def _quote_to_usd(symbol: str, amount: float, price: float, usdjpy: float | None) -> float:
    quote = PAIR[symbol][1]
    if quote == "USD":
        return amount
    if quote == "JPY":
        if usdjpy is None or usdjpy <= 0:
            return 0.0
        return amount / usdjpy
    if price <= 0:
        return 0.0
    return amount / price


def assumptions_payload() -> dict:
    return {
        "account_currency": "USD",
        "start_equity": START_EQUITY,
        "commission_per_side": 0.0,
        "spread": "Dukascopy bid/ask at the bar. No spread floor on the base run.",
        "slippage": "Full fg-risk-0.1.0 deviation cap, adverse, on market entries and stop exits. Take-profit is a limit.",
        "swap": "contract * price * (base_rate - quote_rate) / 365, converted to USD. Wednesday times three.",
        "swap_rates": SWAP_RATES,
        "stress_spread_extra": STRESS_SPREAD_EXTRA,
        "contracts": {symbol: SPECS[symbol].contract for symbol in SYMBOLS},
        "intrabar": "If stop and take-profit are both inside the bar, the stop fills. A gap through the stop fills at the open plus adverse slippage.",
        "signal_timing": "Signal on the closed M15 bar. Fill at the next M15 open of that symbol, including across the weekend.",
        "indicators": "Bid prices. H1 and H4 are resampled on the UTC grid from those M15 bids.",
        "source": SOURCE,
    }
