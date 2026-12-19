import { instrument, INSTRUMENTS } from "../instruments";
import type { Bar, MarketDataProvider, Quote, Timeframe } from "../types";

const BASE: Record<string, number> = {
  EURUSD: 1.0852,
  GBPUSD: 1.2678,
  USDJPY: 149.85,
  USDCHF: 0.8812,
  AUDUSD: 0.6584,
  USDCAD: 1.3621,
  NZDUSD: 0.5912,
  EURJPY: 162.45,
  XAUUSD: 2042.5,
  XAGUSD: 24.125,
};

const SPREAD_PIPS: Record<string, number> = {
  EURUSD: 0.8,
  GBPUSD: 1.2,
  USDJPY: 1.0,
  USDCHF: 1.4,
  AUDUSD: 1.1,
  USDCAD: 1.3,
  NZDUSD: 1.5,
  EURJPY: 1.8,
  XAUUSD: 0.35,
  XAGUSD: 0.03,
};

function pipSize(symbol: string): number {
  const ins = instrument(symbol);
  if (!ins) return 0.0001;
  if (symbol === "USDJPY" || symbol === "EURJPY") return 0.01;
  if (symbol === "XAUUSD") return 0.1;
  if (symbol === "XAGUSD") return 0.001;
  return 0.0001;
}

function wobble(symbol: string): number {
  const t = Math.floor(Date.now() / 60_000);
  const hash = symbol.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return Math.sin(t + hash) * pipSize(symbol) * 3;
}

function midPrice(symbol: string): number {
  return (BASE[symbol] ?? 1) + wobble(symbol);
}

const TF_SECONDS: Record<Timeframe, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14_400,
  D1: 86_400,
};

export const stubProvider: MarketDataProvider = {
  attribution: {
    id: "stub",
    label: "Simulated stub (dev)",
    redistributionAllowed: false,
  },

  async fetchQuotes(symbols: string[]): Promise<Quote[]> {
    const now = new Date().toISOString();
    return symbols.map((symbol) => {
      const sym = symbol.toUpperCase();
      const mid = midPrice(sym);
      const pip = pipSize(sym);
      const spread = (SPREAD_PIPS[sym] ?? 1) * pip;
      const bid = mid - spread / 2;
      const ask = mid + spread / 2;
      const base = BASE[sym] ?? mid;
      const changeAbs = mid - base;
      const changePct = (changeAbs / base) * 100;
      return {
        symbol: sym,
        bid,
        ask,
        mid,
        spread,
        changeAbs,
        changePct,
        lastUpdate: now,
        freshness: "indicative",
        provider: stubProvider.attribution,
      };
    });
  },

  async fetchBars(symbol: string, tf: Timeframe, limit = 200): Promise<Bar[]> {
    const sym = symbol.toUpperCase();
    const step = TF_SECONDS[tf];
    const now = Math.floor(Date.now() / 1000);
    const aligned = now - (now % step);
    const bars: Bar[] = [];
    let price = midPrice(sym);
    for (let i = limit - 1; i >= 0; i -= 1) {
      const time = aligned - i * step;
      const noise = Math.sin(time / 800 + sym.length) * pipSize(sym) * 8;
      const open = price;
      const close = price + noise;
      const high = Math.max(open, close) + pipSize(sym);
      const low = Math.min(open, close) - pipSize(sym);
      bars.push({ time, open, high, low, close, volume: 0 });
      price = close;
    }
    return bars;
  },
};

export function allStubQuotes(): Promise<Quote[]> {
  return stubProvider.fetchQuotes(INSTRUMENTS.map((i) => i.symbol));
}