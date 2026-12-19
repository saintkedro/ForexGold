import assert from "node:assert/strict";
import test from "node:test";

import { atr, ema, macd, rsi } from "./index";

test("ema produces values after warmup", () => {
  const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const line = ema(values, 3);
  assert.equal(line[1], null);
  assert.ok(line[9]! > line[2]!);
});

test("rsi stays within 0-100", () => {
  const closes = Array.from({ length: 30 }, (_, i) => 100 + Math.sin(i / 3) * 2);
  const line = rsi(closes, 14);
  const last = line.at(-1)!;
  assert.ok(last >= 0 && last <= 100);
});

test("macd returns aligned arrays", () => {
  const closes = Array.from({ length: 40 }, (_, i) => 1.08 + i * 0.0001);
  const { macd: m, signal, histogram } = macd(closes);
  assert.equal(m.length, closes.length);
  assert.equal(signal.length, closes.length);
  assert.equal(histogram.length, closes.length);
});

test("atr is positive after warmup", () => {
  const bars = Array.from({ length: 20 }, (_, i) => ({
    time: i,
    open: 1,
    high: 1.01,
    low: 0.99,
    close: 1,
  }));
  const line = atr(bars, 14);
  assert.ok(line.at(-1)! > 0);
});