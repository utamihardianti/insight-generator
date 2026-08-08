import { NextResponse } from "next/server";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import type { Entry } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const raw = await getRedis().lrange<Entry>(ENTRIES_KEY, 0, -1);
  return NextResponse.json({ entries: raw });
}
