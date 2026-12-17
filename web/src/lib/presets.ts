/** Beginner presets. Ceilings match fg-risk-0.1.0. Live stays false. */

export type StrategyName = "forex" | "gold";

export type RiskDraft = {
  riskPerTradePct: number;
  dailyLossLimitPct: number;
  maxDrawdownPct: number;
  maxOpenPositions: number;
  maxTradesPerDay: number;
  rewardMultiple: number;
  consecutiveLossesBeforePause: number;
  maxDeviationPointsForex: number;
  maxDeviationPointsGold: number;
  flattenOnDailyLoss: boolean;
  flattenOnDrawdown: boolean;
};

export const DEFAULT_RISK: RiskDraft = {
  riskPerTradePct: 0.5,
  dailyLossLimitPct: 2,
  maxDrawdownPct: 10,
  maxOpenPositions: 3,
  maxTradesPerDay: 5,
  rewardMultiple: 2,
  consecutiveLossesBeforePause: 3,
  maxDeviationPointsForex: 10,
  maxDeviationPointsGold: 50,
  flattenOnDailyLoss: true,
  flattenOnDrawdown: true,
};

export const PRESET_COPY: Record<StrategyName, { title: string; body: string }> = {
  forex: {
    title: "Forex",
    body: "The bot looks for a higher-timeframe trend and a pullback on the 15-minute chart. The stop is 1.5 times the recent price range. The target is twice that distance.",
  },
  gold: {
    title: "Gold",
    body: "Gold uses the same idea with a wider stop, 2 times the recent price range, because XAUUSD usually moves more than a major pair. The target is still twice the stop distance.",
  },
};

function numberField(
  input: FormData,
  key: string,
  low: number,
  high: number,
  fallback: number,
  errors: string[],
): number {
  const raw = input.get(key);
  if (raw === null) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < low || value > high) {
    errors.push(`${key} must stay between ${low} and ${high}.`);
    return fallback;
  }
  return value;
}

export function parseRisk(input: FormData): { risk: RiskDraft } | { error: string } {
  const errors: string[] = [];
  const risk: RiskDraft = {
    ...DEFAULT_RISK,
    riskPerTradePct: numberField(input, "riskPerTradePct", 0.1, 1, DEFAULT_RISK.riskPerTradePct, errors),
    dailyLossLimitPct: numberField(input, "dailyLossLimitPct", 0.5, 5, DEFAULT_RISK.dailyLossLimitPct, errors),
    maxDrawdownPct: numberField(input, "maxDrawdownPct", 5, 20, DEFAULT_RISK.maxDrawdownPct, errors),
    maxOpenPositions: numberField(input, "maxOpenPositions", 1, 5, DEFAULT_RISK.maxOpenPositions, errors),
    maxTradesPerDay: numberField(input, "maxTradesPerDay", 1, 10, DEFAULT_RISK.maxTradesPerDay, errors),
    rewardMultiple: numberField(input, "rewardMultiple", 1, 5, DEFAULT_RISK.rewardMultiple, errors),
    consecutiveLossesBeforePause: numberField(
      input,
      "consecutiveLossesBeforePause",
      2,
      3,
      DEFAULT_RISK.consecutiveLossesBeforePause,
      errors,
    ),
  };
  if (errors.length > 0) {
    return { error: errors[0] };
  }
  return { risk };
}

export function parseAccount(input: FormData): { accountLogin: string; brokerName: string } | { error: string } {
  for (const key of input.keys()) {
    if (key.toLowerCase().includes("password")) {
      return { error: "Broker passwords are not collected." };
    }
  }
  const accountLogin = String(input.get("accountLogin") ?? "").trim();
  const brokerName = String(input.get("brokerName") ?? "").trim();
  if (!/^[0-9]{1,20}$/.test(accountLogin)) {
    return { error: "Enter the MT5 account number, digits only." };
  }
  if (brokerName.length < 1 || brokerName.length > 80) {
    return { error: "Enter the broker name." };
  }
  return { accountLogin, brokerName };
}
