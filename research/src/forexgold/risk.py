"""fg-risk-0.1.0 sizing and pre-trade checks.

This module accepts or rejects an entry. It does not send an order.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

STRATEGY_VERSION = "fg-trend-0.1.0"
RISK_VERSION = "fg-risk-0.1.0"

CEILINGS = {
    "riskPerTradePct": (0.1, 1.0),
    "dailyLossLimitPct": (0.5, 5.0),
    "maxDrawdownPct": (5.0, 20.0),
    "maxOpenPositions": (1, 5),
    "maxTradesPerDay": (1, 10),
    "rewardMultiple": (1.0, 5.0),
    "consecutiveLossesBeforePause": (2, 3),
    "maxDeviationPointsForex": (0, 10),
    "maxDeviationPointsGold": (0, 50),
}


class ProfileError(Exception):
    def __init__(self, code: str, detail: str) -> None:
        self.code = code
        self.detail = detail
        super().__init__(f"{code}: {detail}")


@dataclass(frozen=True)
class RiskProfile:
    version: str
    risk_per_trade_pct: float
    daily_loss_limit_pct: float
    max_drawdown_pct: float
    max_open_positions: int
    max_trades_per_day: int
    reward_multiple: float
    consecutive_losses_before_pause: int
    stop_loss_required: bool
    martingale_enabled: bool
    grid_enabled: bool
    flatten_on_daily_loss: bool
    flatten_on_drawdown: bool
    max_deviation_points_forex: int
    max_deviation_points_gold: int
    live_trading_enabled: bool


@dataclass(frozen=True)
class Rejection:
    code: str
    detail: str


@dataclass(frozen=True)
class SymbolSpec:
    logical_symbol: str
    broker_symbol: str
    bid: float
    ask: float
    point: float
    digits: int
    tick_size: float
    tick_value_account_ccy: float
    volume_min: float
    volume_step: float
    volume_max: float
    stops_level_points: int = 0
    freeze_level_points: int = 0
    trade_allowed: bool = True
    hedging_account: bool = True
    net_volume: float = 0.0

    @property
    def spread_price(self) -> float:
        return self.ask - self.bid


@dataclass(frozen=True)
class AccountView:
    login: str
    equity: float
    trade_mode: str
    broker_date: date
    live_trading_input: bool = False


@dataclass(frozen=True)
class LicenseView:
    valid_within_grace: bool
    modes: str


@dataclass(frozen=True)
class EntryProposal:
    direction: str
    bar_open_time: datetime
    atr: float
    sl_atr_mult: float
    max_spread_atr_fraction: float
    strategy_version: str = STRATEGY_VERSION


@dataclass
class OpenPosition:
    logical_symbol: str
    signal_identity: str
    direction: str
    volume: float


@dataclass
class RiskState:
    day: date
    day_start_equity: float
    equity_peak: float
    trades_today: int = 0
    loss_streak: int = 0
    resume_on: date | None = None
    daily_locked: bool = False
    drawdown_locked: bool = False
    journal: set[str] = field(default_factory=set)
    positions: dict[str, OpenPosition] = field(default_factory=dict)


@dataclass(frozen=True)
class RiskDecision:
    accepted: bool
    rejections: tuple[Rejection, ...]
    lots: float | None
    entry_reference: float | None
    stop_loss: float | None
    take_profit: float | None
    risk_amount_account_ccy: float | None
    stop_distance_price: float | None
    profile_version: str
    flatten: bool
    signal_identity: str | None


def load_risk_profile(data: dict) -> RiskProfile:
    if data.get("version") != RISK_VERSION:
        raise ProfileError("RISK_CEILING", "Unsupported risk profile version.")
    if data.get("stopLossRequired") is not True:
        raise ProfileError("RISK_CEILING", "A stop loss is required.")
    if data.get("martingaleEnabled") is not False or data.get("gridEnabled") is not False:
        raise ProfileError("RISK_CEILING", "Martingale and grid recovery are disabled.")
    if data.get("liveTradingEnabled") is not False:
        raise ProfileError("LIVE_DISABLED", "Live trading is not enabled in this profile.")
    _within("riskPerTradePct", data["riskPerTradePct"])
    _within("dailyLossLimitPct", data["dailyLossLimitPct"])
    _within("maxDrawdownPct", data["maxDrawdownPct"])
    _within("maxOpenPositions", data["maxOpenPositions"])
    _within("maxTradesPerDay", data["maxTradesPerDay"])
    _within("rewardMultiple", data["rewardMultiple"])
    _within("consecutiveLossesBeforePause", data["consecutiveLossesBeforePause"])
    _within("maxDeviationPointsForex", data["maxDeviationPointsForex"])
    _within("maxDeviationPointsGold", data["maxDeviationPointsGold"])
    return RiskProfile(
        version=data["version"],
        risk_per_trade_pct=float(data["riskPerTradePct"]),
        daily_loss_limit_pct=float(data["dailyLossLimitPct"]),
        max_drawdown_pct=float(data["maxDrawdownPct"]),
        max_open_positions=int(data["maxOpenPositions"]),
        max_trades_per_day=int(data["maxTradesPerDay"]),
        reward_multiple=float(data["rewardMultiple"]),
        consecutive_losses_before_pause=int(data["consecutiveLossesBeforePause"]),
        stop_loss_required=True,
        martingale_enabled=False,
        grid_enabled=False,
        flatten_on_daily_loss=bool(data["flattenOnDailyLoss"]),
        flatten_on_drawdown=bool(data["flattenOnDrawdown"]),
        max_deviation_points_forex=int(data["maxDeviationPointsForex"]),
        max_deviation_points_gold=int(data["maxDeviationPointsGold"]),
        live_trading_enabled=False,
    )


def signal_identity(
    strategy_version: str, login: str, logical_symbol: str, direction: str, bar_open_time: datetime
) -> str:
    stamp = bar_open_time.strftime("%Y-%m-%dT%H:%M:%SZ")
    return f"{strategy_version}|{login}|{logical_symbol}|{direction}|{stamp}"


class RiskEngine:
    def __init__(self, profile: RiskProfile, state: RiskState) -> None:
        self.profile = profile
        self.state = state

    def submit(
        self,
        account: AccountView,
        license_view: LicenseView,
        symbol: SymbolSpec,
        proposal: EntryProposal,
    ) -> RiskDecision:
        decision = self.evaluate(account, license_view, symbol, proposal)
        if decision.flatten:
            self.state.positions.clear()
        if decision.accepted and decision.signal_identity is not None and decision.lots is not None:
            self.state.journal.add(decision.signal_identity)
            self.state.trades_today += 1
            self.state.positions[symbol.logical_symbol] = OpenPosition(
                logical_symbol=symbol.logical_symbol,
                signal_identity=decision.signal_identity,
                direction=proposal.direction,
                volume=decision.lots,
            )
        return decision

    def record_close(self, logical_symbol: str, net_profit: float, closed_on: date) -> None:
        self.state.positions.pop(logical_symbol, None)
        if net_profit < 0:
            self.state.loss_streak += 1
        else:
            self.state.loss_streak = 0
        if self.state.loss_streak >= self.profile.consecutive_losses_before_pause:
            self.state.resume_on = closed_on + timedelta(days=1)

    def evaluate(
        self,
        account: AccountView,
        license_view: LicenseView,
        symbol: SymbolSpec,
        proposal: EntryProposal,
    ) -> RiskDecision:
        self._roll_day(account.broker_date, account.equity)
        if not self.state.drawdown_locked and account.equity > self.state.equity_peak:
            self.state.equity_peak = account.equity

        rejections: list[Rejection] = []
        if _live_blocked(account, license_view, self.profile):
            rejections.append(Rejection("LIVE_DISABLED", "Real-account entries are disabled."))
        if not license_view.valid_within_grace:
            rejections.append(Rejection("LICENSE", "No valid license inside the grace window."))
        if self._paused(account.broker_date):
            rejections.append(Rejection("PAUSED", "New entries are paused."))

        spec_problem = _symbol_problem(symbol)
        if spec_problem is not None:
            rejections.append(spec_problem)

        identity = signal_identity(
            proposal.strategy_version,
            account.login,
            symbol.logical_symbol,
            proposal.direction,
            proposal.bar_open_time,
        )
        if proposal.direction in {"long", "short"} and identity in self.state.journal:
            rejections.append(Rejection("DUPLICATE", identity))

        if proposal.direction not in {"long", "short"}:
            rejections.append(Rejection("DIRECTION_FLAT", proposal.direction))
        elif (
            not symbol.hedging_account
            and symbol.net_volume != 0
        ):
            rejections.append(
                Rejection("SYMBOL_OCCUPIED", "Netting account already has volume on this symbol.")
            )
        elif symbol.logical_symbol in self.state.positions:
            rejections.append(Rejection("SYMBOL_OCCUPIED", "This EA already holds the symbol."))
        elif len(self.state.positions) >= self.profile.max_open_positions:
            rejections.append(Rejection("MAX_POSITIONS", "Open position cap reached."))

        if self.state.trades_today >= self.profile.max_trades_per_day:
            rejections.append(Rejection("MAX_TRADES_DAY", "Daily trade cap reached."))

        daily_loss = _daily_loss_hit(self.state, account.equity, self.profile)
        if daily_loss:
            self.state.daily_locked = True
            rejections.append(Rejection("DAILY_LOSS", "Daily loss limit reached."))
        drawdown_hit = _drawdown_hit(self.state, account.equity, self.profile)
        if drawdown_hit:
            self.state.drawdown_locked = True
            rejections.append(Rejection("DRAWDOWN", "Maximum drawdown reached."))
        flatten = (daily_loss and self.profile.flatten_on_daily_loss) or (
            drawdown_hit and self.profile.flatten_on_drawdown
        )

        prices = _bracket(symbol, proposal, self.profile)
        if prices is None:
            rejections.append(Rejection("STOP_DISTANCE", "A positive stop distance is required."))
            return _decision(False, rejections, None, self.profile, flatten, identity)

        entry_reference, stop_loss, take_profit, stop_distance = prices
        if stop_distance <= 0 or stop_loss <= 0:
            rejections.append(Rejection("STOP_DISTANCE", "Stop loss is missing after normalization."))
            return _decision(False, rejections, None, self.profile, False, identity)

        spread_limit = proposal.max_spread_atr_fraction * proposal.atr
        if proposal.atr <= 0 or symbol.spread_price > spread_limit:
            rejections.append(Rejection("SPREAD", "Spread is wider than the ATR fraction."))

        lots, sizing_rejection = _size(account.equity, self.profile, symbol, stop_distance)
        if sizing_rejection is not None:
            rejections.append(sizing_rejection)

        if rejections:
            return _decision(False, rejections, None, self.profile, flatten, identity)
        return RiskDecision(
            accepted=True,
            rejections=(),
            lots=lots,
            entry_reference=entry_reference,
            stop_loss=stop_loss,
            take_profit=take_profit,
            risk_amount_account_ccy=_risk_amount(account.equity, self.profile),
            stop_distance_price=stop_distance,
            profile_version=self.profile.version,
            flatten=False,
            signal_identity=identity,
        )

    def _roll_day(self, today: date, equity: float) -> None:
        if self.state.day == today:
            return
        self.state.day = today
        self.state.day_start_equity = equity
        self.state.trades_today = 0
        self.state.daily_locked = False
        if self.state.resume_on is not None and today >= self.state.resume_on:
            self.state.resume_on = None

    def roll_day(self, today: date, equity: float) -> None:
        self._roll_day(today, equity)

    def update_limits(self, equity: float) -> bool:
        """Update the peak and loss locks from a marked equity. True means flatten EA positions once."""
        was_daily = self.state.daily_locked
        was_drawdown = self.state.drawdown_locked
        if not self.state.drawdown_locked and equity > self.state.equity_peak:
            self.state.equity_peak = equity
        daily_loss = _daily_loss_hit(self.state, equity, self.profile)
        if daily_loss:
            self.state.daily_locked = True
        drawdown_hit = _drawdown_hit(self.state, equity, self.profile)
        if drawdown_hit:
            self.state.drawdown_locked = True
        return (daily_loss and self.profile.flatten_on_daily_loss and not was_daily) or (
            drawdown_hit and self.profile.flatten_on_drawdown and not was_drawdown
        )

    def _paused(self, today: date) -> bool:
        if self.state.daily_locked or self.state.drawdown_locked:
            return True
        return self.state.resume_on is not None and today < self.state.resume_on


def _live_blocked(account: AccountView, license_view: LicenseView, profile: RiskProfile) -> bool:
    if account.trade_mode != "real":
        return False
    if not account.live_trading_input or not profile.live_trading_enabled:
        return True
    return license_view.modes == "demo"


def _symbol_problem(symbol: SymbolSpec) -> Rejection | None:
    if (
        not symbol.trade_allowed
        or symbol.tick_size <= 0
        or symbol.tick_value_account_ccy <= 0
        or symbol.volume_step <= 0
        or symbol.point <= 0
    ):
        return Rejection("SYMBOL_SPEC", "Symbol specification cannot be used for sizing.")
    return None


def _daily_loss_hit(state: RiskState, equity: float, profile: RiskProfile) -> bool:
    if state.daily_locked:
        return True
    limit = state.day_start_equity * (profile.daily_loss_limit_pct / 100)
    return equity - state.day_start_equity <= -limit


def _drawdown_hit(state: RiskState, equity: float, profile: RiskProfile) -> bool:
    if state.drawdown_locked:
        return True
    if state.equity_peak <= 0:
        return True
    drawdown = (state.equity_peak - equity) / state.equity_peak
    return drawdown >= profile.max_drawdown_pct / 100


def _bracket(
    symbol: SymbolSpec, proposal: EntryProposal, profile: RiskProfile
) -> tuple[float, float, float, float] | None:
    if proposal.direction not in {"long", "short"} or proposal.atr <= 0 or proposal.sl_atr_mult <= 0:
        return None
    distance = proposal.atr * proposal.sl_atr_mult
    minimum = max(symbol.stops_level_points, symbol.freeze_level_points) * symbol.point
    if distance < minimum:
        distance = minimum
    entry_reference = symbol.ask if proposal.direction == "long" else symbol.bid
    if proposal.direction == "long":
        stop_loss = _normalize(entry_reference - distance, symbol.digits)
        take_profit = _normalize(
            entry_reference + distance * profile.reward_multiple, symbol.digits
        )
    else:
        stop_loss = _normalize(entry_reference + distance, symbol.digits)
        take_profit = _normalize(
            entry_reference - distance * profile.reward_multiple, symbol.digits
        )
    return entry_reference, stop_loss, take_profit, abs(entry_reference - stop_loss)


def _size(
    equity: float, profile: RiskProfile, symbol: SymbolSpec, stop_distance: float
) -> tuple[float | None, Rejection | None]:
    risk_amount = _risk_amount(equity, profile)
    stop_ticks = stop_distance / symbol.tick_size
    loss_per_lot = stop_ticks * symbol.tick_value_account_ccy
    if loss_per_lot <= 0 or risk_amount <= 0:
        return None, Rejection("SIZING", "Risk amount or loss per lot is not positive.")
    raw_lots = risk_amount / loss_per_lot
    lots = math.floor((raw_lots + 1e-12) / symbol.volume_step) * symbol.volume_step
    lots = round(lots, 8)
    if lots < symbol.volume_min:
        return None, Rejection("SIZING", "Normalized volume is below the broker minimum.")
    if lots > symbol.volume_max:
        capped = symbol.volume_max
        if capped * loss_per_lot > risk_amount * 1.05:
            return None, Rejection("SIZING", "Volume cap exceeds the risk budget.")
        lots = capped
    if lots * loss_per_lot > risk_amount * 1.05:
        return None, Rejection("SIZING", "Rounded volume exceeds the risk budget.")
    return lots, None


def _risk_amount(equity: float, profile: RiskProfile) -> float:
    return equity * (profile.risk_per_trade_pct / 100)


def _normalize(price: float, digits: int) -> float:
    return round(price, digits)


def _decision(
    accepted: bool,
    rejections: list[Rejection],
    lots: float | None,
    profile: RiskProfile,
    flatten: bool,
    identity: str | None,
) -> RiskDecision:
    return RiskDecision(
        accepted=accepted,
        rejections=tuple(rejections),
        lots=lots,
        entry_reference=None,
        stop_loss=None,
        take_profit=None,
        risk_amount_account_ccy=None,
        stop_distance_price=None,
        profile_version=profile.version,
        flatten=flatten,
        signal_identity=identity,
    )


def _within(name: str, value: float) -> None:
    low, high = CEILINGS[name]
    if value < low or value > high:
        raise ProfileError("RISK_CEILING", f"{name} {value} is outside {low}..{high}.")
