import { instrument } from "../instruments";
import { checkRateLimit } from "../rate-limit";
import { stubProvider } from "./stub";
import type { Bar, MarketDataProvider, Quote, Timeframe } from "../types";

const INTERVAL: Record<Timeframe, string> = {
  M1: "1min",
  M5: "5min",
  M15: "15min",
  M30: "30min",
  H1: "1h",
  H4: "4h",
  D1: "1day",
};

function apiKey(): string | undefined {
  return process.env.TWELVE_DATA_API_KEY?.trim() || undefined;
}

async function tdFetch(path: string, params: Record<string, string>): Promise<unknown> {
  const key = apiKey();
  if (!key) throw new Error("TWELVE_DATA_API_KEY not configured");
  const limit = checkRateLimit();
  if (!limit.allowed) {
    throw new Error(`Twelve Data rate limit; retry in ${limit.retryAfterMs}ms`);
  }
  const url = new URL(`https://api.twelvedata.com${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  url.searchParams.set("apikey", key);
  const res = await fetch(url.toString(), { next: { revalidate: 0 } });
  if (!res.ok) {
    throw new Error(`Twelve Data HTTP ${res.status}`);
  }
  return res.json();
}

export const twelveDataProvider: MarketDataProvider = {
  attribution: {
    id: "twelve-data",
    label: "Twelve Data (indicative)",
    redistributionAllowed: false,
  },

  async fetchQuotes(symbols: string[]): Promise<Quote[]> {
    const now = new Date().toISOString();
    const out: Quote[] = [];
    for (const symbol of symbols) {
      const ins = instrument(symbol);
      if (!ins) continue;
      const data = (await tdFetch("/quote", { symbol: ins.twelveDataSymbol, format: "JSON" })) as {
        close?: string;
        bid?: string;
        ask?: string;
        percent_change?: string;
        datetime?: string;
      };
      const mid = Number(data.close ?? data.bid ?? 0);
      const bid = Number(data.bid ?? mid);
      const ask = Number(data.ask ?? mid);
      const changePct = Number(data.percent_change ?? 0);
      out.push({
        symbol: ins.symbol,
        bid,
        ask,
        mid: (bid + ask) / 2,
        spread: ask - bid,
        changePct,
        changeAbs: (mid * changePct) / 100,
        lastUpdate: data.datetime ? new Date(data.datetime).toISOString() : now,
        freshness: "indicative",
        provider: twelveDataProvider.attribution,
      });
    }
    return out;
  },

  async fetchBars(symbol: string, tf: Timeframe, limit = 200): Promise<Bar[]> {
    const ins = instrument(symbol);
    if (!ins) return [];
    const data = (await tdFetch("/time_series", {
      symbol: ins.twelveDataSymbol,
      interval: INTERVAL[tf],
      outputsize: String(limit),
      format: "JSON",
    })) as { values?: { datetime: string; open: string; high: string; low: string; close: string }[] };
    const values = data.values ?? [];
    return values
      .map((row) => ({
        time: Math.floor(new Date(row.datetime).getTime() / 1000),
        open: Number(row.open),
        high: Number(row.high),
        low: Number(row.low),
        close: Number(row.close),
      }))
      .reverse();
  },
};

export function activeProvider(): MarketDataProvider {
  return apiKey() ? twelveDataProvider : stubProvider;
}