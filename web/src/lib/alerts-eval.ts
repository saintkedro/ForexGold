import { lastClosedBarTime } from "./bar-time";
import { atr, ema, macd, rsi } from "./indicators";
import type { AlertRule } from "./alerts";
import type { Bar, Quote, Timeframe } from "@/server/market/types";

export type AlertFire = {
  alertId: string;
  message: string;
  barTime: number;
  dedupeKey: string;
};

export function alertDedupeKey(alertId: string, barTime: number): string {
  return `${alertId}:${barTime}`;
}

export type EvalInput = {
  rules: AlertRule[];
  quote: Quote;
  bars: Bar[];
  tf: Timeframe;
  firedKeys: Set<string>;
  nowSec?: number;
};

function emaCrossedUp(e20: (number | null)[], e50: (number | null)[], i: number): boolean {
  if (i < 1) return false;
  const prev20 = e20[i - 1];
  const prev50 = e50[i - 1];
  const cur20 = e20[i];
  const cur50 = e50[i];
  if (prev20 == null || prev50 == null || cur20 == null || cur50 == null) return false;
  return prev20 <= prev50 && cur20 > cur50;
}

function emaCrossedDown(e20: (number | null)[], e50: (number | null)[], i: number): boolean {
  if (i < 1) return false;
  const prev20 = e20[i - 1];
  const prev50 = e50[i - 1];
  const cur20 = e20[i];
  const cur50 = e50[i];
  if (prev20 == null || prev50 == null || cur20 == null || cur50 == null) return false;
  return prev20 >= prev50 && cur20 < cur50;
}

export function evaluateAlertRules(input: EvalInput): AlertFire[] {
  const { rules, quote, bars, tf, firedKeys } = input;
  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  const barTime = lastClosedBarTime(bars, tf, nowSec);
  const closed = bars.filter((b) => b.time <= barTime);
  if (closed.length < 30) return [];

  const closes = closed.map((b) => b.close);
  const i = closed.length - 1;
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const rLine = rsi(closes, 14);
  const r = rLine[i];
  const { macd: mLine, signal: sLine } = macd(closes);
  const m = mLine[i];
  const s = sLine[i];
  const mPrev = mLine[i - 1];
  const sPrev = sLine[i - 1];
  const atrLine = atr(closed, 14);
  const atrVal = atrLine[i];

  const out: AlertFire[] = [];

  for (const rule of rules) {
    if (!rule.enabled || rule.symbol !== quote.symbol) continue;
    const ruleTf = rule.timeframe ?? "H1";
    if (ruleTf !== tf) continue;

    let hit = false;
    let detail = "";

    switch (rule.type) {
      case "price_above":
        hit = quote.mid >= rule.value;
        detail = `mid ${quote.mid.toFixed(5)} >= ${rule.value}`;
        break;
      case "price_below":
        hit = quote.mid <= rule.value;
        detail = `mid ${quote.mid.toFixed(5)} <= ${rule.value}`;
        break;
      case "pct_move":
        hit = Math.abs(quote.changePct) >= rule.value;
        detail = `day move ${quote.changePct.toFixed(2)}% (threshold ${rule.value}%)`;
        break;
      case "rsi_above":
        hit = r != null && r >= rule.value;
        detail = `RSI ${r?.toFixed(1)} >= ${rule.value}`;
        break;
      case "rsi_below":
        hit = r != null && r <= rule.value;
        detail = `RSI ${r?.toFixed(1)} <= ${rule.value}`;
        break;
      case "ema_cross_bull":
        hit = emaCrossedUp(e20, e50, i);
        detail = "EMA20 crossed above EMA50 on closed bar";
        break;
      case "ema_cross_bear":
        hit = emaCrossedDown(e20, e50, i);
        detail = "EMA20 crossed below EMA50 on closed bar";
        break;
      case "macd_cross_bull":
        hit = mPrev != null && sPrev != null && m != null && s != null && mPrev <= sPrev && m > s;
        detail = "MACD crossed above signal on closed bar";
        break;
      case "macd_cross_bear":
        hit = mPrev != null && sPrev != null && m != null && s != null && mPrev >= sPrev && m < s;
        detail = "MACD crossed below signal on closed bar";
        break;
      case "atr_above":
        hit = atrVal != null && atrVal >= rule.value;
        detail = `ATR ${atrVal?.toFixed(5)} >= ${rule.value}`;
        break;
      case "spread_wide":
        hit = quote.spread >= rule.value;
        detail = `spread ${quote.spread.toFixed(5)} >= ${rule.value}`;
        break;
      default:
        break;
    }

    if (!hit) continue;
    const key = alertDedupeKey(rule.id, barTime);
    if (firedKeys.has(key)) continue;
    out.push({
      alertId: rule.id,
      message: `${quote.symbol} ${rule.type}: ${detail}`,
      barTime,
      dedupeKey: key,
    });
  }

  return out;
}

/** Schema placeholder for future email channel delivery. */
export type AlertDeliveryChannel = "in_app" | "browser" | "email";

export type AlertDeliveryPayload = {
  alertId: string;
  message: string;
  channels: AlertDeliveryChannel[];
  email?: string;
};