import type { Timeframe } from "@/server/market/types";

export type AlertType =
  | "price_above"
  | "price_below"
  | "pct_move"
  | "rsi_above"
  | "rsi_below"
  | "ema_cross_bull"
  | "ema_cross_bear"
  | "macd_cross_bull"
  | "macd_cross_bear"
  | "atr_above"
  | "spread_wide";

export type AlertRule = {
  id: string;
  symbol: string;
  type: AlertType;
  value: number;
  timeframe?: Timeframe;
  enabled: boolean;
  createdAt: string;
  notifyEmail?: string;
};

export type AlertEvent = {
  id: string;
  alertId: string;
  firedAt: string;
  barTime?: number;
  message: string;
};

const RULES_KEY = "fg_alerts_rules";
const EVENTS_KEY = "fg_alerts_events";
const DEDUPE_KEY = "fg_alerts_dedupe";

export function loadRules(): AlertRule[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RULES_KEY) ?? "[]") as AlertRule[];
  } catch {
    return [];
  }
}

export function saveRules(rules: AlertRule[]): void {
  localStorage.setItem(RULES_KEY, JSON.stringify(rules));
}

export function loadEvents(): AlertEvent[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(EVENTS_KEY) ?? "[]") as AlertEvent[];
  } catch {
    return [];
  }
}

export function pushEvent(event: AlertEvent): void {
  const events = [event, ...loadEvents()].slice(0, 100);
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

export function dedupeKey(alertId: string, barTime: number): string {
  return `${alertId}:${barTime}`;
}

export function loadFiredKeys(): Set<string> {
  try {
    const map = JSON.parse(localStorage.getItem(DEDUPE_KEY) ?? "{}") as Record<string, boolean>;
    return new Set(Object.keys(map).filter((k) => map[k]));
  } catch {
    return new Set();
  }
}

export function wasFired(key: string): boolean {
  try {
    const map = JSON.parse(localStorage.getItem(DEDUPE_KEY) ?? "{}") as Record<string, boolean>;
    return Boolean(map[key]);
  } catch {
    return false;
  }
}

export function markFired(key: string): void {
  const map = JSON.parse(localStorage.getItem(DEDUPE_KEY) ?? "{}") as Record<string, boolean>;
  map[key] = true;
  localStorage.setItem(DEDUPE_KEY, JSON.stringify(map));
}

export function markFiredBatch(keys: string[]): void {
  const map = JSON.parse(localStorage.getItem(DEDUPE_KEY) ?? "{}") as Record<string, boolean>;
  for (const key of keys) {
    map[key] = true;
  }
  localStorage.setItem(DEDUPE_KEY, JSON.stringify(map));
}