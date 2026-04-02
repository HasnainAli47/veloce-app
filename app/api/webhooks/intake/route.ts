export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { analyzeProjectBrief } from "@/lib/ai";
import { broadcastSSE } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-webhook-signature") ?? "";
  const secret = process.env.WEBHOOK_SECRET!;
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;

  const sigValid = signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

  if (!sigValid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let payload: { title?: string; description?: string; budgetRange?: string; timelineUrgency?: string; contactName?: string; contactEmail?: string; contactCompany?: string };
  try { payload = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 }); }

  if (!payload.title || !payload.description || !payload.contactEmail) {
    return NextResponse.json({ error: "Missing required fields: title, description, contactEmail" }, { status: 422 });
  }

  const brief = await prisma.brief.create({
    data: {
      title: payload.title, description: payload.description,
      budgetRange: payload.budgetRange ?? "Not specified", timelineUrgency: payload.timelineUrgency ?? "Not specified",
      contactName: payload.contactName ?? "Unknown", contactEmail: payload.contactEmail,
      contactCompany: payload.contactCompany, source: "WEBHOOK",
      events: { create: { type: "STATUS_CHANGE", data: { from: null, to: "NEW", note: "Brief submitted via webhook" } } },
    },
  });

  analyzeProjectBrief(payload.title, payload.description, payload.budgetRange ?? "Unknown", payload.timelineUrgency ?? "Unknown")
    .then(async ({ result, rawResponse }) => {
      await prisma.aiAnalysis.create({
        data: { briefId: brief.id, features: result.features, category: result.category, effortMin: result.effortMin, effortMax: result.effortMax, suggestedStack: result.suggestedStack, complexityScore: result.complexityScore, rawResponse: rawResponse as object },
      });
      broadcastSSE("brief:new", { id: brief.id, title: brief.title, status: brief.status, complexityScore: result.complexityScore, createdAt: brief.createdAt });
    }).catch(console.error);

  return NextResponse.json({ id: brief.id, received: true }, { status: 201 });
}
