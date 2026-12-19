import { NextResponse } from "next/server";

import { runSignalCentre } from "@/server/signals/engine";
import type { Timeframe } from "@/server/market";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const tf = (new URL(request.url).searchParams.get("tf") ?? "H1").toUpperCase() as Timeframe;
  const signals = await runSignalCentre(tf);
  return NextResponse.json({ signals });
}