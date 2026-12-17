import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { DEFAULT_RISK, type RiskDraft, type StrategyName } from "./presets";

export type DemoState = {
  strategy: StrategyName;
  risk: RiskDraft;
  accounts: { accountLogin: string; brokerName: string }[];
  notes: { ts: string; text: string }[];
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
      {
        ts: "Sample",
        text: "Open trades keep their stop loss even when new entries are paused.",
      },
    ],
  };
}

export function readState(): DemoState {
  try {
    return JSON.parse(readFileSync(FILE, "utf8")) as DemoState;
  } catch {
    return fresh();
  }
}

export function writeState(state: DemoState): void {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(state, null, 2));
}
