import type { Bar } from "@/server/market/types";

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"] as const;

const PAIRS: { symbol: string; base: string; quote: string }[] = [
  { symbol: "EURUSD", base: "EUR", quote: "USD" },
  { symbol: "GBPUSD", base: "GBP", quote: "USD" },
  { symbol: "USDJPY", base: "USD", quote: "JPY" },
  { symbol: "USDCHF", base: "USD", quote: "CHF" },
  { symbol: "AUDUSD", base: "AUD", quote: "USD" },
  { symbol: "USDCAD", base: "USD", quote: "CAD" },
  { symbol: "NZDUSD", base: "NZD", quote: "USD" },
];

export type StrengthRow = { currency: string; score: number };

export function currencyStrengthFromBars(series: Record<string, Bar[]>): StrengthRow[] {
  const scores = new Map<string, number[]>();
  for (const c of CURRENCIES) scores.set(c, []);

  for (const pair of PAIRS) {
    const bars = series[pair.symbol];
    if (!bars || bars.length < 2) continue;
    const first = bars[0].close;
    const last = bars[bars.length - 1].close;
    const pct = ((last - first) / first) * 100;
    scores.get(pair.base)!.push(pct);
    scores.get(pair.quote)!.push(-pct);
  }

  const rows: StrengthRow[] = CURRENCIES.map((currency) => {
    const list = scores.get(currency) ?? [];
    const score = list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
    return { currency, score };
  });
  return rows.sort((a, b) => b.score - a.score);
}