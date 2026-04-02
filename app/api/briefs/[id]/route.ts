export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { invalidateAnalyticsCache, redis, CACHE_KEYS } from "@/lib/redis";
import { broadcastSSE } from "@/lib/utils";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as { id: string; role: string };
  const { id } = await params;

  const brief = await prisma.brief.findUnique({
    where: { id },
    include: {
      aiAnalysis: true,
      notes: {
        include: { user: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      events: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
      assignments: {
        include: {
          user: { select: { id: true, name: true } },
          assignedBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!brief) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (user.role === "REVIEWER") {
    const isAssigned = brief.assignments.some((a: { userId: string }) => a.userId === user.id);
    if (!isAssigned) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(brief);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as { id: string; role: string };
  const body = await req.json();
  const { id } = await params;

  const briefWithAI = await prisma.brief.findUnique({ where: { id }, include: { aiAnalysis: true } });
  if (!briefWithAI) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const brief = briefWithAI;

  if (body.status && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can change status" }, { status: 403 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (body.status && body.status !== brief.status) {
      await tx.event.create({
        data: { briefId: id, userId: user.id, type: "STATUS_CHANGE", data: { from: brief.status, to: body.status } },
      });
    }

    if (body.aiOverride && brief.aiAnalysis) {
      await tx.aiAnalysis.update({
        where: { briefId: id },
        data: {
          effortMin: body.aiOverride.effortMin ?? undefined,
          effortMax: body.aiOverride.effortMax ?? undefined,
          complexityScore: body.aiOverride.complexityScore ?? undefined,
          overriddenBy: user.id,
          overrideReason: body.aiOverride.reason,
        },
      });
    }

    return tx.brief.update({ where: { id }, data: body.status ? { status: body.status } : {} });
  });

  await invalidateAnalyticsCache();
  await redis.del(CACHE_KEYS.briefList());
  await redis.del(CACHE_KEYS.briefList(updated.status));

  if (body.status) {
    broadcastSSE("brief:updated", { id, status: updated.status, updatedAt: updated.updatedAt });
  }

  return NextResponse.json(updated);
}
