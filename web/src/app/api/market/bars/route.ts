import { NextResponse } from "next/server";

import { getBars, type Timeframe } from "@/server/market";

const TFS = new Set(["M1", "M5", "M15", "M30", "H1", "H4", "D1"]);

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") ?? "EURUSD").toUpperCase();
  const tf = (searchParams.get("tf") ?? "H1").toUpperCase();
  const limit = Math.min(500, Math.max(50, Number(searchParams.get("limit") ?? 200)));
  if (!TFS.has(tf)) {
    return NextResponse.json({ error: "Invalid timeframe" }, { status: 400 });
  }
  const bars = await getBars(symbol, tf as Timeframe, limit);
  return NextResponse.json({ symbol, tf, bars });
}