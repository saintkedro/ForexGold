import type { RiskDraft, StrategyName } from "./presets";

export type PracticeOutcome = "target" | "stop" | "skipped";

export type PracticePlan = {
  id: string;
  symbol: string;
  profile: StrategyName;
  title: string;
  story: string;
  direction: "long" | "short" | "flat";
  entry: number | null;
  stop: number | null;
  target: number | null;
  lots: number | null;
  outcome: PracticeOutcome;
  pnl: number;
  reason: string;
};

type Setup = {
  id: string;
  symbol: string;
  profile: StrategyName;
  title: string;
  story: string;
  direction: "long" | "short";
  entry: number;
  atr: number;
  slMult: number;
  tick: number;
  tickValue: number;
  digits: number;
  outcome: "target" | "stop";
};

const SETUPS: Setup[] = [
  {
    id: "eurusd-target",
    symbol: "EURUSD",
    profile: "forex",
    title: "Euro, target reached",
    story: "The higher timeframes are up, and the 15-minute chart resumed after a pullback.",
    direction: "long",
    entry: 1.0852,
    atr: 0.0008,
    slMult: 1.5,
    tick: 0.00001,
    tickValue: 1,
    digits: 5,
    outcome: "target",
  },
  {
    id: "eurusd-stop",
    symbol: "EURUSD",
    profile: "forex",
    title: "Euro, stop hit",
    story: "Same long setup. Price falls through the stop before the target.",
    direction: "long",
    entry: 1.0852,
    atr: 0.0008,
    slMult: 1.5,
    tick: 0.00001,
    tickValue: 1,
    digits: 5,
    outcome: "stop",
  },
  {
    id: "gold-target",
    symbol: "XAUUSD",
    profile: "gold",
    title: "Gold, target reached",
    story: "Gold is in an uptrend. The stop is wider than Forex because the range is larger.",
    direction: "long",
    entry: 2650,
    atr: 8,
    slMult: 2,
    tick: 0.01,
    tickValue: 1,
    digits: 2,
    outcome: "target",
  },
];

export const PRACTICE_IDS = [...SETUPS.map((setup) => setup.id), "spread-skip"] as const;

export function practicePlan(id: string, risk: RiskDraft, equity: number): PracticePlan | null {
  if (id === "spread-skip") {
    return {
      id,
      symbol: "EURUSD",
      profile: "forex",
      title: "Skipped, spread too wide",
      story: "The trend rules passed, then the bot refused the order because the spread was wider than the limit.",
      direction: "flat",
      entry: null,
      stop: null,
      target: null,
      lots: null,
      outcome: "skipped",
      pnl: 0,
      reason: "No order. The stop would not have been optional. The bot simply does not enter.",
    };
  }
  const setup = SETUPS.find((item) => item.id === id);
  if (!setup) {
    return null;
  }
  const distance = round(setup.atr * setup.slMult, setup.digits + 2);
  const stop = round(
    setup.direction === "long" ? setup.entry - distance : setup.entry + distance,
    setup.digits,
  );
  const target = round(
    setup.direction === "long"
      ? setup.entry + distance * risk.rewardMultiple
      : setup.entry - distance * risk.rewardMultiple,
    setup.digits,
  );
  const riskAmount = equity * (risk.riskPerTradePct / 100);
  const lossPerLot = (distance / setup.tick) * setup.tickValue;
  const rawLots = riskAmount / lossPerLot;
  const lots = Math.floor(rawLots * 100 + 1e-9) / 100;
  if (lots < 0.01) {
    return {
      ...blank(setup),
      outcome: "skipped",
      pnl: 0,
      reason: "Skipped. The lot size would have been below 0.01, and the bot will not raise it.",
    };
  }
  const loss = lossPerLot * lots;
  const pnl = setup.outcome === "stop" ? -loss : loss * risk.rewardMultiple;
  return {
    id: setup.id,
    symbol: setup.symbol,
    profile: setup.profile,
    title: setup.title,
    story: setup.story,
    direction: setup.direction,
    entry: setup.entry,
    stop,
    target,
    lots,
    outcome: setup.outcome,
    pnl: round(pnl, 2),
    reason:
      setup.outcome === "stop"
        ? "The stop closed the practice trade. The loss stays near the risk you set."
        : "The target closed the practice trade. The gain is the stop distance times your target multiple.",
  };
}

function blank(setup: Setup): PracticePlan {
  return {
    id: setup.id,
    symbol: setup.symbol,
    profile: setup.profile,
    title: setup.title,
    story: setup.story,
    direction: "flat",
    entry: null,
    stop: null,
    target: null,
    lots: null,
    outcome: "skipped",
    pnl: 0,
    reason: "",
  };
}

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

export function money(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toFixed(2)}`;
}

export function price(value: number, digits: number): string {
  return value.toFixed(digits);
}
