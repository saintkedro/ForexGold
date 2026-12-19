import { NextResponse } from "next/server";

import { getQuotes, SYMBOLS } from "@/server/market";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get("symbols");
  const symbols = symbolsParam
    ? symbolsParam.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean)
    : SYMBOLS;
  const quotes = await getQuotes(symbols);
  return NextResponse.json({ quotes });
}