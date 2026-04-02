export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redis, CACHE_KEYS, CACHE_TTL } from "@/lib/redis";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cacheKey = CACHE_KEYS.analytics();
  const cached = await redis.get(cacheKey);
  if (cached) return NextResponse.json(cached);

  const [statusCounts, categoryBreakdown, complexityOverTime, briefs] = await Promise.all([
    prisma.brief.groupBy({ by: ["status"], _count: { status: true } }),
    prisma.aiAnalysis.groupBy({ by: ["category"], _count: { category: true }, _avg: { complexityScore: true } }),
    prisma.aiAnalysis.findMany({ select: { complexityScore: true, createdAt: true, category: true }, orderBy: { createdAt: "asc" }, take: 100 }),
    prisma.brief.findMany({ select: { status: true, budgetRange: true, createdAt: true } }),
  ]);

  const total = briefs.length;
  const won = briefs.filter((b: { status: string }) => b.status === "WON").length;
  const conversionRate = total > 0 ? Math.round((won / total) * 100) : 0;

  const BUDGET_VALUES: Record<string, number> = {
    "< $5,000": 2500, "$5,000 - $15,000": 10000, "$15,000 - $50,000": 32500,
    "$50,000 - $100,000": 75000, "> $100,000": 150000,
  };

  const activePipeline = briefs
    .filter((b: { status: string }) => b.status !== "ARCHIVED")
    .reduce((sum: number, b: { budgetRange: string }) => sum + (BUDGET_VALUES[b.budgetRange] ?? 0), 0);

  const analytics = {
    statusCounts: Object.fromEntries(statusCounts.map((s: { status: string; _count: { status: number } }) => [s.status, s._count.status])),
    categoryBreakdown: categoryBreakdown.map((c: { category: string; _count: { category: number }; _avg: { complexityScore: number | null } }) => ({
      category: c.category, count: c._count.category, avgComplexity: Math.round((c._avg.complexityScore ?? 0) * 10) / 10,
    })),
    conversionRate, total, won, activePipeline,
    complexityTrend: complexityOverTime.map((a: { complexityScore: number; createdAt: Date; category: string }) => ({
      date: a.createdAt.toISOString().split("T")[0], score: a.complexityScore, category: a.category,
    })),
  };

  await redis.setex(cacheKey, CACHE_TTL.ANALYTICS, analytics);
  return NextResponse.json(analytics);
}
