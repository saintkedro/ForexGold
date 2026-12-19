import assert from "node:assert/strict";
import test from "node:test";

import { readState } from "./store";

test("readState returns defaults when file missing fields", () => {
  const state = readState();
  assert.ok(Array.isArray(state.openPositions));
  assert.ok(Array.isArray(state.closedPositions));
  assert.ok(typeof state.equity === "number");
});