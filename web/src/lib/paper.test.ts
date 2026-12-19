import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_SIM_COST, simTradePnl } from "./paper";
import { lotsForRisk } from "./risk-calculator";

test("sim pnl subtracts round-turn commission", () => {
  const pnl = simTradePnl({
    entry: 1.08,
    exit: 1.081,
    lots: 0.1,
    side: "buy",
    symbol: "EURUSD",
    model: { ...DEFAULT_SIM_COST, commissionPerLotUsd: 5 },
  });
  assert.ok(pnl < 10);
});

test("lots for risk enforces 1 percent ceiling", () => {
  const bad = lotsForRisk({
    equity: 10_000,
    riskPct: 2,
    entry: 1.1,
    stop: 1.09,
    symbol: "EURUSD",
  });
  assert.ok(bad.error);
  const ok = lotsForRisk({
    equity: 10_000,
    riskPct: 1,
    entry: 1.1,
    stop: 1.09,
    symbol: "EURUSD",
  });
  assert.ok(ok.lots > 0);
});