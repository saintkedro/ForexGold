import type { StrategyName } from "./presets";

export function pipSizeFor(symbol: string): number {
  if (symbol.includes("JPY")) return 0.01;
  if (symbol.startsWith("XAU")) return 0.1;
  if (symbol.startsWith("XAG")) return 0.001;
  return 0.0001;
}

/** Simplified pip value per standard lot in USD for practice sizing. */
export function pipValuePerLot(symbol: string): number {
  if (symbol.startsWith("XAU")) return 10;
  if (symbol.startsWith("XAG")) return 50;
  if (symbol.includes("JPY")) return 9;
  return 10;
}

export function lotsForRisk(params: {
  equity: number;
  riskPct: number;
  entry: number;
  stop: number;
  symbol: string;
  maxRiskPct?: number;
}): { lots: number; riskUsd: number; error?: string } {
  const maxRisk = params.maxRiskPct ?? 1;
  if (params.riskPct > maxRisk) {
    return { lots: 0, riskUsd: 0, error: `Risk per trade must be ${maxRisk}% or less.` };
  }
  const pip = pipSizeFor(params.symbol);
  const stopPips = Math.abs(params.entry - params.stop) / pip;
  if (stopPips <= 0) {
    return { lots: 0, riskUsd: 0, error: "Stop must differ from entry." };
  }
  const riskUsd = (params.equity * params.riskPct) / 100;
  const pipVal = pipValuePerLot(params.symbol);
  const lots = riskUsd / (stopPips * pipVal);
  const rounded = Math.round(Math.min(1, Math.max(0.01, lots)) * 100) / 100;
  return { lots: rounded, riskUsd: Math.round(riskUsd * 100) / 100 };
}

export function strategyLabel(name: StrategyName): string {
  return name === "gold" ? "Gold" : "Forex";
}