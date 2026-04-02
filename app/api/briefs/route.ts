export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redis, CACHE_KEYS, CACHE_TTL } from "@/lib/redis";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;
  const cursor = searchParams.get("cursor") ?? undefined;
  const limit = Math.min(Number(searchParams.get("limit") ?? "20"), 50);

  const cacheKey = cursor ? null : CACHE_KEYS.briefList(status);

  if (cacheKey) {
    const cached = await redis.get(cacheKey);
    if (cached) return NextResponse.json(cached);
  }

  const briefs = await prisma.brief.findMany({
    where: status ? { status: status as any } : undefined,
    take: limit + 1,
    cursor: cursor ? { id: cursor } : undefined,
    skip: cursor ? 1 : 0,
    orderBy: { createdAt: "desc" },
    include: {
      aiAnalysis: {
        select: { category: true, complexityScore: true, effortMin: true, effortMax: true },
      },
      assignments: {
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });

  const hasMore = briefs.length > limit;
  const items = hasMore ? briefs.slice(0, limit) : briefs;
  const nextCursor = hasMore ? items[items.length - 1].id : null;
  const result = { items, nextCursor, hasMore };

  if (cacheKey) await redis.setex(cacheKey, CACHE_TTL.BRIEF_LIST, result);

  return NextResponse.json(result);
}
