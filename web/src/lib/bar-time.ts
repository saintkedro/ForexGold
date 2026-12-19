import type { Bar, Timeframe } from "@/server/market/types";

export const TF_SECONDS: Record<Timeframe, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14_400,
  D1: 86_400,
};

export function completedBars(bars: Bar[], tf: Timeframe, nowSec = Math.floor(Date.now() / 1000)): Bar[] {
  if (bars.length < 2) return bars;
  const duration = TF_SECONDS[tf];
  const last = bars[bars.length - 1];
  if (last.time + duration > nowSec) {
    return bars.slice(0, -1);
  }
  return bars;
}

export function lastClosedBarTime(bars: Bar[], tf: Timeframe, nowSec = Math.floor(Date.now() / 1000)): number {
  const closed = completedBars(bars, tf, nowSec);
  return closed.at(-1)?.time ?? Math.floor(nowSec / TF_SECONDS[tf]) * TF_SECONDS[tf];
}