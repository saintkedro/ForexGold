import assert from "node:assert/strict";
import test from "node:test";

import {
  applyStaleFreshness,
  clearMarketCacheForTests,
  isQuoteCacheFresh,
  setCachedQuote,
  STALE_AFTER_MS,
} from "./cache";
import type { Quote } from "./types";

function sampleQuote(lastUpdate: string): Quote {
  return {
    symbol: "EURUSD",
    bid: 1,
    ask: 1.0002,
    mid: 1.0001,
    spread: 0.0002,
    changePct: 0,
    changeAbs: 0,
    lastUpdate,
    freshness: "indicative",
    provider: { id: "stub", label: "stub", redistributionAllowed: false },
  };
}

test("stale freshness applied when quote is old", () => {
  clearMarketCacheForTests();
  const old = new Date(Date.now() - STALE_AFTER_MS - 1000).toISOString();
  const q = applyStaleFreshness(sampleQuote(old));
  assert.equal(q.freshness, "stale");
});

test("quote cache round trip", () => {
  clearMarketCacheForTests();
  const q = sampleQuote(new Date().toISOString());
  setCachedQuote(q);
  assert.equal(q.symbol, "EURUSD");
  assert.equal(isQuoteCacheFresh("EURUSD"), true);
});

test("cache miss is not fresh after clear", () => {
  clearMarketCacheForTests();
  assert.equal(isQuoteCacheFresh("EURUSD"), false);
});