import type { Bar } from "@/server/market/types";

export function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (i + 1 < period) {
      out.push(null);
      continue;
    }
    if (prev === null) {
      const seed = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      prev = seed;
      out.push(seed);
      continue;
    }
    prev = v * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function rsi(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = closes.map(() => null);
  if (closes.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = closes[i] - closes[i - 1];
    avgGain += Math.max(change, 0);
    avgLoss += Math.max(-change, 0);
  }
  avgGain /= period;
  avgLoss /= period;
  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  out[period] = 100 - 100 / (1 + rs);
  for (let i = period + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    out[i] = 100 - 100 / (1 + rs);
  }
  return out;
}

export function macd(
  closes: number[],
  fast = 12,
  slow = 26,
  signal = 9,
): { macd: (number | null)[]; signal: (number | null)[]; histogram: (number | null)[] } {
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macdLine: (number | null)[] = closes.map((_, i) => {
    if (fastEma[i] == null || slowEma[i] == null) return null;
    return fastEma[i]! - slowEma[i]!;
  });
  const macdNums = macdLine.map((v) => v ?? 0);
  const signalLine = ema(
    macdNums.map((v, i) => (macdLine[i] == null ? 0 : v)),
    signal,
  ).map((v, i) => (macdLine[i] == null ? null : v));
  const histogram = macdLine.map((m, i) => {
    if (m == null || signalLine[i] == null) return null;
    return m - signalLine[i]!;
  });
  return { macd: macdLine, signal: signalLine, histogram };
}

export function atr(bars: Bar[], period = 14): (number | null)[] {
  const trs: number[] = [];
  for (let i = 0; i < bars.length; i += 1) {
    if (i === 0) {
      trs.push(bars[i].high - bars[i].low);
      continue;
    }
    const prev = bars[i - 1];
    const tr = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - prev.close),
      Math.abs(bars[i].low - prev.close),
    );
    trs.push(tr);
  }
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < trs.length; i += 1) {
    sum += trs[i];
    if (i + 1 < period) {
      out.push(null);
      continue;
    }
    if (i + 1 === period) {
      out.push(sum / period);
      continue;
    }
    const prev = out[i - 1]!;
    out.push((prev * (period - 1) + trs[i]) / period);
  }
  return out;
}

export { completedBars, lastClosedBarTime, TF_SECONDS } from "../bar-time";