export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { analyzeProjectBrief } from "@/lib/ai";
import { intakeRatelimit } from "@/lib/redis";
import { broadcastSSE } from "@/lib/utils";

const IntakeSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(20).max(5000),
  budgetRange: z.string().min(1),
  timelineUrgency: z.string().min(1),
  contactName: z.string().min(2).max(100),
  contactEmail: z.string().email(),
  contactCompany: z.string().max(100).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";
  const { success, limit, remaining } = await intakeRatelimit.limit(ip);
  if (!success) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute." },
      { status: 429, headers: { "X-RateLimit-Limit": String(limit), "X-RateLimit-Remaining": String(remaining) } }
    );
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const parsed = IntakeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }

  const data = parsed.data;
  const brief = await prisma.brief.create({
    data: {
      title: data.title, description: data.description, budgetRange: data.budgetRange,
      timelineUrgency: data.timelineUrgency, contactName: data.contactName,
      contactEmail: data.contactEmail, contactCompany: data.contactCompany,
      source: "FORM",
      events: { create: { type: "STATUS_CHANGE", data: { from: null, to: "NEW", note: "Brief submitted via form" } } },
    },
  });

  analyzeProjectBrief(data.title, data.description, data.budgetRange, data.timelineUrgency)
    .then(async ({ result, rawResponse }) => {
      await prisma.aiAnalysis.create({
        data: {
          briefId: brief.id, features: result.features, category: result.category,
          effortMin: result.effortMin, effortMax: result.effortMax,
          suggestedStack: result.suggestedStack, complexityScore: result.complexityScore,
          rawResponse: rawResponse as object,
        },
      });
      await prisma.event.create({ data: { briefId: brief.id, type: "AI_ANALYZED", data: { category: result.category, complexityScore: result.complexityScore } } });
      broadcastSSE("brief:new", { id: brief.id, title: brief.title, status: brief.status, complexityScore: result.complexityScore, createdAt: brief.createdAt });
    }).catch(console.error);

  return NextResponse.json({ id: brief.id, success: true }, { status: 201 });
}
