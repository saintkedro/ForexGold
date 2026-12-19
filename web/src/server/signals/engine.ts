import { completedBars, ema, macd, rsi } from "@/lib/indicators";
import { getBars, INSTRUMENTS, type Timeframe } from "@/server/market";

export type SignalAction = "BUY" | "SELL" | "WAIT";

export type InstrumentSignal = {
  symbol: string;
  timeframe: Timeframe;
  action: SignalAction;
  summary: string;
  invalidation: string;
  asOf: string;
};

async function signalFor(symbol: string, tf: Timeframe): Promise<InstrumentSignal> {
  const raw = await getBars(symbol, tf, 120);
  const bars = completedBars(raw, tf);
  const closes = bars.map((b) => b.close);
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const r = rsi(closes, 14).at(-1);
  const { macd: m, signal: s } = macd(closes);
  const mLast = m.at(-1);
  const sLast = s.at(-1);

  let action: SignalAction = "WAIT";
  let summary = "No clear alignment on closed candles.";
  const last = bars.at(-1);
  const asOf = last ? new Date(last.time * 1000).toISOString() : new Date().toISOString();

  if (e20.at(-1) != null && e50.at(-1) != null && r != null && mLast != null && sLast != null) {
    const bull = e20.at(-1)! > e50.at(-1)! && r > 45 && r < 70 && mLast > sLast;
    const bear = e20.at(-1)! < e50.at(-1)! && r < 55 && r > 30 && mLast < sLast;
    if (bull) {
      action = "BUY";
      summary = "EMA20 above EMA50, RSI supportive, MACD above signal (informational only).";
    } else if (bear) {
      action = "SELL";
      summary = "EMA20 below EMA50, RSI soft, MACD below signal (informational only).";
    }
  }

  return {
    symbol,
    timeframe: tf,
    action,
    summary,
    invalidation: "Invalidate if a closed candle breaks the opposing EMA50 with RSI extreme.",
    asOf,
  };
}

export async function runSignalCentre(tf: Timeframe = "H1"): Promise<InstrumentSignal[]> {
  return Promise.all(INSTRUMENTS.map((i) => signalFor(i.symbol, tf)));
}