export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = session.user as { id: string; role: string };
  if (admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }

  const { userId } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 422 });

  const assignment = await prisma.assignment.upsert({
    where: { briefId_userId: { briefId: ((await params).id), userId } },
    update: {},
    create: { briefId: ((await params).id), userId, assignedById: admin.id },
    include: { user: { select: { id: true, name: true } } },
  });

  await prisma.event.create({
    data: {
      briefId: ((await params).id),
      userId: admin.id,
      type: "ASSIGNMENT",
      data: { assignedTo: userId },
    },
  });

  return NextResponse.json(assignment, { status: 201 });
}
