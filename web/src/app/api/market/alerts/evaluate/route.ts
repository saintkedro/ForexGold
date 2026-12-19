import { NextResponse } from "next/server";

import { evaluateAlertRules, type AlertFire } from "@/lib/alerts-eval";
import type { AlertRule } from "@/lib/alerts";
import { getBars, getQuotes } from "@/server/market";
import type { Timeframe } from "@/server/market/types";

export const dynamic = "force-dynamic";

type Body = {
  rules?: AlertRule[];
  firedKeys?: string[];
  tf?: Timeframe;
};

export async function POST(request: Request) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const rules = body.rules ?? [];
  const tf = body.tf ?? "H1";
  const firedKeys = new Set(body.firedKeys ?? []);
  const symbols = [...new Set(rules.map((r) => r.symbol))];
  const quotes = await getQuotes(symbols);
  const fires: AlertFire[] = [];

  for (const quote of quotes) {
    const bars = await getBars(quote.symbol, tf, 120);
    fires.push(
      ...evaluateAlertRules({
        rules,
        quote,
        bars,
        tf,
        firedKeys,
      }),
    );
  }

  return NextResponse.json({ fires, tf });
}