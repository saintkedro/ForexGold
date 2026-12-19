import assert from "node:assert/strict";
import test from "node:test";

import { completedBars } from "./bar-time";
import type { Bar } from "@/server/market/types";

test("completedBars drops in-progress H1 candle", () => {
  const now = 1_700_000_000;
  const bars: Bar[] = [
    { time: now - 7200, open: 1, high: 1, low: 1, close: 1 },
    { time: now - 3600, open: 1, high: 1, low: 1, close: 1 },
    { time: now - 100, open: 1, high: 1, low: 1, close: 1 },
  ];
  const closed = completedBars(bars, "H1", now);
  assert.equal(closed.length, 2);
});