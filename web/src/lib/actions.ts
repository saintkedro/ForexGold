"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getQuote } from "@/server/market";

import {
  applySimSlippage,
  applySpreadToEntry,
  DEFAULT_SIM_COST,
  markPosition,
  simTradePnl,
} from "./paper";
import { practicePlan } from "./practice";
import { parseAccount, parseRisk, type StrategyName } from "./presets";
import { lotsForRisk, pipSizeFor } from "./risk-calculator";
import { readState, writeState } from "./store";

export async function enterDemo() {
  const jar = await cookies();
  jar.set("fg_demo", "1", { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/app/intelligence");
}

export async function leaveDemo() {
  const jar = await cookies();
  jar.delete("fg_demo");
  redirect("/");
}

export async function saveConfig(form: FormData) {
  const strategy = String(form.get("strategy") ?? "");
  if (strategy !== "forex" && strategy !== "gold") {
    redirect("/app/config?error=Choose+Forex+or+Gold.");
  }
  const parsed = parseRisk(form);
  if ("error" in parsed) {
    redirect(`/app/config?error=${encodeURIComponent(parsed.error)}`);
  }
  const state = readState();
  state.strategy = strategy as StrategyName;
  state.risk = parsed.risk;
  state.notes.unshift({
    ts: new Date().toISOString(),
    text: `Preset saved: ${strategy}, ${parsed.risk.riskPerTradePct}% risk per trade, target ${parsed.risk.rewardMultiple} times the stop. Live trading stays off.`,
  });
  writeState(state);
  redirect("/app/config?saved=1");
}

export async function saveAccount(form: FormData) {
  const parsed = parseAccount(form);
  if ("error" in parsed) {
    redirect(`/app/accounts?error=${encodeURIComponent(parsed.error)}`);
  }
  const state = readState();
  if (state.accounts.some((account) => account.accountLogin === parsed.accountLogin)) {
    redirect("/app/accounts?error=That+account+number+is+already+listed.");
  }
  state.accounts.push(parsed);
  state.notes.unshift({
    ts: new Date().toISOString(),
    text: `Recorded MT5 account ${parsed.accountLogin} at ${parsed.brokerName}. No password was stored.`,
  });
  writeState(state);
  redirect("/app/accounts?saved=1");
}

export async function recordPractice(form: FormData) {
  const id = String(form.get("setup") ?? "");
  const state = readState();
  const plan = practicePlan(id, state.risk, state.equity);
  if (!plan) {
    redirect("/app/practice?error=Choose+a+practice+setup.");
  }
  if (plan.outcome !== "skipped") {
    state.equity = Math.round((state.equity + plan.pnl) * 100) / 100;
    state.paperTrades.unshift({
      id: plan.id,
      title: plan.title,
      symbol: plan.symbol,
      pnl: plan.pnl,
      equityAfter: state.equity,
    });
  }
  state.notes.unshift({
    ts: new Date().toISOString(),
    text: `${plan.title}. ${plan.reason}`,
  });
  writeState(state);
  redirect(`/app/practice?setup=${plan.id}&done=1`);
}

export async function openPaperPosition(form: FormData) {
  const symbol = String(form.get("symbol") ?? "EURUSD").toUpperCase();
  const side = String(form.get("side") ?? "buy") === "sell" ? "sell" : "buy";
  const stop = Number(form.get("stop"));
  const target = Number(form.get("target"));
  if (!stop || !target) {
    redirect("/app/practice/paper?error=Stop+and+target+are+required.");
  }
  const quote = await getQuote(symbol);
  if (!quote) {
    redirect("/app/practice/paper?error=Quote+unavailable.");
  }
  const pip = pipSizeFor(symbol);
  const rawEntry = applySpreadToEntry(quote.bid, quote.ask, side, DEFAULT_SIM_COST.spreadMultiplier);
  const entry = applySimSlippage(rawEntry, side, pip, DEFAULT_SIM_COST);
  const state = readState();
  const riskPct = state.risk.riskPerTradePct;
  if (riskPct > 1) {
    redirect("/app/practice/paper?error=Risk+per+trade+must+be+1%25+or+less.");
  }
  const sizing = lotsForRisk({
    equity: state.equity,
    riskPct,
    entry,
    stop,
    symbol,
  });
  if (sizing.error) {
    redirect(`/app/practice/paper?error=${encodeURIComponent(sizing.error)}`);
  }
  const lots = Math.min(1, Math.max(0.01, Number(form.get("lots") ?? sizing.lots)));
  const maxLots = sizing.lots * 1.05;
  if (lots > maxLots) {
    redirect("/app/practice/paper?error=Lots+exceed+1%25+risk+for+that+stop.");
  }
  state.openPositions.push({
    id: `pos-${Date.now()}`,
    symbol,
    side,
    lots,
    entry,
    stop,
    target,
    openedAt: new Date().toISOString(),
    indicativeEntry: true,
    strategy: state.strategy,
  });
  state.orders.push({
    id: `ord-${Date.now()}`,
    symbol,
    side,
    lots,
    createdAt: new Date().toISOString(),
    status: "filled",
  });
  state.notes.unshift({
    ts: new Date().toISOString(),
    text: `Paper ${side} ${symbol} at indicative ${entry} (not for redistribution).`,
  });
  writeState(state);
  redirect("/app/practice/paper?saved=1");
}

export async function closePaperPosition(form: FormData) {
  const id = String(form.get("id") ?? "");
  const state = readState();
  const idx = state.openPositions.findIndex((p) => p.id === id);
  if (idx < 0) {
    redirect("/app/practice/paper?error=Position+not+found.");
  }
  const pos = state.openPositions[idx];
  const quote = await getQuote(pos.symbol);
  const pip = pipSizeFor(pos.symbol);
  const exit = quote
    ? applySimSlippage(pos.side === "buy" ? quote.bid : quote.ask, pos.side === "buy" ? "sell" : "buy", pip, DEFAULT_SIM_COST)
    : pos.entry;
  const pnl = simTradePnl({
    entry: pos.entry,
    exit,
    lots: pos.lots,
    side: pos.side,
    symbol: pos.symbol,
  });
  state.equity = Math.round((state.equity + pnl) * 100) / 100;
  state.openPositions.splice(idx, 1);
  state.closedPositions.unshift({
    ...pos,
    closedAt: new Date().toISOString(),
    exit,
    pnl,
  });
  state.paperTrades.unshift({
    id: pos.id,
    title: `Paper close ${pos.symbol}`,
    symbol: pos.symbol,
    pnl,
    equityAfter: state.equity,
  });
  writeState(state);
  redirect("/app/practice/paper?closed=1");
}

export async function refreshPaperMarks() {
  const state = readState();
  for (const pos of state.openPositions) {
    const quote = await getQuote(pos.symbol);
    if (!quote) continue;
    pos.floatingPnl = markPosition(pos.entry, quote.mid, pos.lots, pos.side, pos.symbol);
  }
  writeState(state);
  redirect("/app/practice/paper?marks=1");
}
