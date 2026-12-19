import { NextResponse } from "next/server";

import { getMarketMeta } from "@/server/market";

export const dynamic = "force-dynamic";

export async function GET() {
  const meta = await getMarketMeta();
  return NextResponse.json(meta);
}