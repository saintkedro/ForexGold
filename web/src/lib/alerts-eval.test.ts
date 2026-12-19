import assert from "node:assert/strict";
import test from "node:test";

import type { AlertRule } from "./alerts";
import { alertDedupeKey, evaluateAlertRules } from "./alerts-eval";
import type { Bar, Quote } from "@/server/market/types";

function quote(overrides: Partial<Quote> = {}): Quote {
  return {
    symbol: "EURUSD",
    bid: 1.085,
    ask: 1.0852,
    mid: 1.0851,
    spread: 0.0002,
    changePct: 0.6,
    changeAbs: 0,
    lastUpdate: new Date().toISOString(),
    freshness: "indicative",
    provider: { id: "stub", label: "stub", redistributionAllowed: false },
    ...overrides,
  };
}

function bars(n: number, start = 1.08): Bar[] {
  const out: Bar[] = [];
  for (let i = 0; i < n; i += 1) {
    const c = start + i * 0.0001;
    out.push({ time: 1_700_000_000 + i * 3600, open: c, high: c + 0.0002, low: c - 0.0002, close: c });
  }
  return out;
}

test("dedupe key is alertId and bar time", () => {
  assert.equal(alertDedupeKey("x", 99), "x:99");
});

test("price above fires once per bar with dedupe set", () => {
  const rules: AlertRule[] = [
    {
      id: "r1",
      symbol: "EURUSD",
      type: "price_above",
      value: 1.08,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];
  const fired = new Set<string>();
  const barTime = 1_700_000_000 + 40 * 3600;
  const series = bars(50);
  const fires = evaluateAlertRules({
    rules,
    quote: quote(),
    bars: series,
    tf: "H1",
    firedKeys: fired,
    nowSec: barTime + 3600,
  });
  assert.equal(fires.length, 1);
  fired.add(fires[0]!.dedupeKey);
  const again = evaluateAlertRules({
    rules,
    quote: quote(),
    bars: series,
    tf: "H1",
    firedKeys: fired,
    nowSec: barTime + 3600,
  });
  assert.equal(again.length, 0);
});

test("pct_move uses quote changePct", () => {
  const rules: AlertRule[] = [
    {
      id: "p1",
      symbol: "EURUSD",
      type: "pct_move",
      value: 0.5,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];
  const series = bars(50);
  const fires = evaluateAlertRules({
    rules,
    quote: quote({ changePct: 0.8 }),
    bars: series,
    tf: "H1",
    firedKeys: new Set(),
    nowSec: series.at(-1)!.time + 3600,
  });
  assert.equal(fires.length, 1);
});