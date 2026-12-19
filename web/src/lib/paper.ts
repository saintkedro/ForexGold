import type { Quote } from "@/server/market/types";

import { pipSizeFor, pipValuePerLot } from "./risk-calculator";

export const DEFAULT_SIM_COST = {
  spreadMultiplier: 1,
  commissionPerLotUsd: 3,
  slippagePips: 0.2,
};

export type SimCostModel = typeof DEFAULT_SIM_COST;

export function applySimSlippage(price: number, side: "buy" | "sell", pip: number, model: SimCostModel): number {
  const slip = model.slippagePips * pip;
  return side === "buy" ? price + slip : price - slip;
}

export function applySpreadToEntry(bid: number, ask: number, side: "buy" | "sell", multiplier: number): number {
  const mid = (bid + ask) / 2;
  const half = ((ask - bid) / 2) * multiplier;
  return side === "buy" ? mid + half : mid - half;
}

export function markPosition(
  entry: number,
  currentMid: number,
  lots: number,
  side: "buy" | "sell",
  symbol: string,
): number {
  const pip = pipSizeFor(symbol);
  const pipVal = pipValuePerLot(symbol);
  const diff = side === "buy" ? currentMid - entry : entry - currentMid;
  const pips = diff / pip;
  return Math.round(pips * pipVal * lots * 100) / 100;
}

export function simTradePnl(params: {
  entry: number;
  exit: number;
  lots: number;
  side: "buy" | "sell";
  symbol: string;
  model?: SimCostModel;
  roundTurn?: boolean;
}): number {
  const model = params.model ?? DEFAULT_SIM_COST;
  const gross = markPosition(params.entry, params.exit, params.lots, params.side, params.symbol);
  const commission = model.commissionPerLotUsd * params.lots * (params.roundTurn === false ? 1 : 2);
  return Math.round((gross - commission) * 100) / 100;
}

export function quoteMid(quote: Quote): number {
  return quote.mid;
}