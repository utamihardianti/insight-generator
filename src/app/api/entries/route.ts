import { NextResponse } from "next/server";
import { redis, ENTRIES_KEY } from "@/lib/redis";
import type { Entry } from "@/lib/types";

export async function GET() {
  const raw = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
  return NextResponse.json({ entries: raw });
}
