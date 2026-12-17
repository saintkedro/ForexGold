"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { practicePlan } from "./practice";
import { parseAccount, parseRisk, type StrategyName } from "./presets";
import { readState, writeState } from "./store";

export async function enterDemo() {
  const jar = await cookies();
  jar.set("fg_demo", "1", { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/app");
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
