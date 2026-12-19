import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { DEFAULT_RISK, type RiskDraft, type StrategyName } from "./presets";
import { migrateLegacyState } from "./store-migrate";

export type PaperTrade = {
  id: string;
  title: string;
  symbol: string;
  pnl: number;
  equityAfter: number;
};

export type PaperPosition = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  lots: number;
  entry: number;
  stop: number;
  target: number;
  openedAt: string;
  indicativeEntry: boolean;
  floatingPnl?: number;
  strategy?: StrategyName;
};

export type ClosedPosition = PaperPosition & {
  closedAt: string;
  exit: number;
  pnl: number;
};

export type PaperOrder = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  lots: number;
  createdAt: string;
  status: "filled" | "cancelled";
};

export type DemoState = {
  strategy: StrategyName;
  risk: RiskDraft;
  accounts: { accountLogin: string; brokerName: string }[];
  notes: { ts: string; text: string }[];
  equity: number;
  paperTrades: PaperTrade[];
  openPositions: PaperPosition[];
  closedPositions: ClosedPosition[];
  orders: PaperOrder[];
  migratedFromLegacy?: boolean;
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
    openPositions: [],
    closedPositions: [],
    orders: [],
  };
}

export function readState(): DemoState {
  try {
    const saved = JSON.parse(readFileSync(FILE, "utf8")) as Partial<DemoState>;
    const base = fresh();
    const state = migrateLegacyState(saved, base);
    if (state.migratedFromLegacy && !saved.migratedFromLegacy) {
      state.notes.unshift({
        ts: new Date().toISOString(),
        text: `Migrated ${saved.paperTrades?.length ?? 0} legacy practice records into closed paper positions (history preserved).`,
      });
      writeState(state);
    }
    return state;
  } catch {
    return fresh();
  }
}

export function writeState(state: DemoState): void {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(state, null, 2));
}