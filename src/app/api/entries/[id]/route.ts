import { NextResponse } from "next/server";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import type { Entry } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const redis = getRedis();

  const entries = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
  const filtered = entries.filter((entry) => entry.id !== id);

  if (filtered.length === entries.length) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  await redis.del(ENTRIES_KEY);
  if (filtered.length > 0) {
    await redis.rpush(ENTRIES_KEY, ...filtered);
  }

  return NextResponse.json({ success: true });
}
