import {
  applyStaleFreshness,
  getCachedBars,
  getCachedQuote,
  isBarsCacheFresh,
  isQuoteCacheFresh,
  setCachedBars,
  setCachedQuote,
} from "./cache";
import { SYMBOLS } from "./instruments";
import { activeProvider } from "./providers/twelve-data";
import type { Bar, MarketMeta, Quote, Timeframe } from "./types";

export async function getQuotes(symbols: string[] = SYMBOLS): Promise<Quote[]> {
  const provider = activeProvider();
  const normalized = symbols.map((s) => s.toUpperCase());
  const missing = normalized.filter((s) => !isQuoteCacheFresh(s));
  if (missing.length > 0) {
    const fresh = await provider.fetchQuotes(missing);
    for (const q of fresh) {
      setCachedQuote(applyStaleFreshness(q));
    }
  }
  return normalized
    .map((s) => getCachedQuote(s))
    .filter((q): q is Quote => Boolean(q))
    .map(applyStaleFreshness);
}

export async function getQuote(symbol: string): Promise<Quote | undefined> {
  const list = await getQuotes([symbol]);
  return list[0];
}

export async function getBars(symbol: string, tf: Timeframe, limit = 200): Promise<Bar[]> {
  const sym = symbol.toUpperCase();
  if (!isBarsCacheFresh(sym, tf)) {
    const provider = activeProvider();
    const bars = await provider.fetchBars(sym, tf, limit);
    setCachedBars(sym, tf, bars);
  }
  return getCachedBars(sym, tf) ?? [];
}

export async function getMarketMeta(): Promise<MarketMeta> {
  const start = Date.now();
  const provider = activeProvider();
  await getQuotes([SYMBOLS[0]]);
  return {
    provider: provider.attribution,
    latencyMs: Date.now() - start,
    serverTime: new Date().toISOString(),
    apiKeyConfigured: Boolean(process.env.TWELVE_DATA_API_KEY?.trim()),
  };
}

export * from "./types";
export { SYMBOLS, INSTRUMENTS, instrument } from "./instruments";