import assert from "node:assert/strict";
import test from "node:test";

import { parseAccount, parseRisk } from "./presets";

test("risk above the ceiling is rejected", () => {
  const form = new FormData();
  form.set("riskPerTradePct", "2");
  form.set("dailyLossLimitPct", "2");
  form.set("maxDrawdownPct", "10");
  form.set("maxOpenPositions", "3");
  form.set("maxTradesPerDay", "5");
  form.set("rewardMultiple", "2");
  form.set("consecutiveLossesBeforePause", "3");
  form.set("maxDeviationPointsForex", "10");
  form.set("maxDeviationPointsGold", "50");
  const result = parseRisk(form);
  assert.ok("error" in result);
});

test("a password field is rejected on the account form", () => {
  const form = new FormData();
  form.set("accountLogin", "123456");
  form.set("brokerName", "Example");
  form.set("password", "secret");
  const result = parseAccount(form);
  assert.deepEqual(result, { error: "Broker passwords are not collected." });
});

test("an account number and broker name are accepted", () => {
  const form = new FormData();
  form.set("accountLogin", "123456");
  form.set("brokerName", "Example Broker");
  assert.deepEqual(parseAccount(form), { accountLogin: "123456", brokerName: "Example Broker" });
});
