import type { Bar, Quote, Timeframe } from "./types";

type Entry<T> = { value: T; storedAt: number };

const quotesCache = new Map<string, Entry<Quote>>();
const barsCache = new Map<string, Entry<Bar[]>>();

export const QUOTE_TTL_MS = 30_000;
export const BAR_TTL_MS = 5 * 60_000;
export const STALE_AFTER_MS = 120_000;

export function quoteKey(symbol: string): string {
  return `q:${symbol}`;
}

export function barsKey(symbol: string, tf: Timeframe): string {
  return `b:${symbol}:${tf}`;
}

export function getCachedQuote(symbol: string): Quote | undefined {
  const entry = quotesCache.get(quoteKey(symbol));
  if (!entry) return undefined;
  return entry.value;
}

export function setCachedQuote(quote: Quote): void {
  quotesCache.set(quoteKey(quote.symbol), { value: quote, storedAt: Date.now() });
}

export function getCachedBars(symbol: string, tf: Timeframe): Bar[] | undefined {
  const entry = barsCache.get(barsKey(symbol, tf));
  if (!entry) return undefined;
  return entry.value;
}

export function setCachedBars(symbol: string, tf: Timeframe, bars: Bar[]): void {
  barsCache.set(barsKey(symbol, tf), { value: bars, storedAt: Date.now() });
}

export function cacheAgeMs(key: string, map: Map<string, Entry<unknown>>): number | null {
  const entry = map.get(key) as Entry<unknown> | undefined;
  if (!entry) return null;
  return Date.now() - entry.storedAt;
}

export function isQuoteCacheFresh(symbol: string): boolean {
  const age = cacheAgeMs(quoteKey(symbol), quotesCache as Map<string, Entry<unknown>>);
  return age !== null && age < QUOTE_TTL_MS;
}

export function isBarsCacheFresh(symbol: string, tf: Timeframe): boolean {
  const age = cacheAgeMs(barsKey(symbol, tf), barsCache as Map<string, Entry<unknown>>);
  return age !== null && age < BAR_TTL_MS;
}

export function applyStaleFreshness(quote: Quote): Quote {
  const updated = Date.parse(quote.lastUpdate);
  if (Number.isNaN(updated)) return quote;
  if (Date.now() - updated > STALE_AFTER_MS) {
    return { ...quote, freshness: "stale" };
  }
  return quote;
}

export function clearMarketCacheForTests(): void {
  quotesCache.clear();
  barsCache.clear();
}