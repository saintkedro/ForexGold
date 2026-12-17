import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { DEFAULT_RISK, type RiskDraft, type StrategyName } from "./presets";

export type PaperTrade = {
  id: string;
  title: string;
  symbol: string;
  pnl: number;
  equityAfter: number;
};

export type DemoState = {
  strategy: StrategyName;
  risk: RiskDraft;
  accounts: { accountLogin: string; brokerName: string }[];
  notes: { ts: string; text: string }[];
  equity: number;
  paperTrades: PaperTrade[];
};

const FILE = path.join(process.cwd(), "data", "demo-state.json");

function fresh(): DemoState {
  return {
    strategy: "forex",
    risk: DEFAULT_RISK,
    accounts: [],
    notes: [
      {
        ts: "Sample",
        text: "EURUSD was skipped because the spread was wider than the limit. This is an example, not a live trade.",
      },
    ],
    equity: 10_000,
    paperTrades: [],
  };
}

export function readState(): DemoState {
  try {
    const saved = JSON.parse(readFileSync(FILE, "utf8")) as Partial<DemoState>;
    const base = fresh();
    return {
      ...base,
      ...saved,
      risk: { ...base.risk, ...saved.risk },
      accounts: saved.accounts ?? [],
      notes: saved.notes ?? base.notes,
      equity: typeof saved.equity === "number" ? saved.equity : base.equity,
      paperTrades: saved.paperTrades ?? [],
    };
  } catch {
    return fresh();
  }
}

export function writeState(state: DemoState): void {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(state, null, 2));
}
