import assert from "node:assert/strict";
import test from "node:test";

import { practicePlan } from "./practice";
import { DEFAULT_RISK } from "./presets";

test("a forex target is about twice the risk and always has a stop", () => {
  const plan = practicePlan("eurusd-target", DEFAULT_RISK, 10_000);
  assert.ok(plan);
  assert.equal(plan.stop !== null, true);
  assert.equal(plan.target !== null && plan.entry !== null && plan.target > plan.entry, true);
  assert.ok(plan.pnl > 0);
  assert.ok(Math.abs(plan.pnl / 50 - DEFAULT_RISK.rewardMultiple) < 0.15);
});

test("a stop loses and a wide spread sends no order", () => {
  const stopped = practicePlan("eurusd-stop", DEFAULT_RISK, 10_000);
  const skipped = practicePlan("spread-skip", DEFAULT_RISK, 10_000);
  assert.ok(stopped && stopped.pnl < 0 && stopped.stop !== null);
  assert.ok(skipped && skipped.pnl === 0 && skipped.lots === null);
});
