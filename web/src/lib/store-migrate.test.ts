import assert from "node:assert/strict";
import test from "node:test";

import { freshDemoState, legacyTradesSample, migrateLegacyState } from "./store-migrate";

test("legacy paperTrades migrate to closedPositions without deletion", () => {
  const base = freshDemoState();
  const saved = {
    ...base,
    paperTrades: legacyTradesSample(),
    migratedFromLegacy: undefined as boolean | undefined,
  };
  const next = migrateLegacyState(saved, base);
  assert.equal(next.migratedFromLegacy, true);
  assert.equal(next.paperTrades.length, 1);
  assert.equal(next.closedPositions.length, 1);
  assert.equal(next.closedPositions[0]!.pnl, 42);
});