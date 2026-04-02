export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { broadcastSSE } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as { id: string; role: string; name: string };
  const { content } = await req.json();

  if (!content?.trim()) {
    return NextResponse.json({ error: "Note content required" }, { status: 422 });
  }

  const note = await prisma.note.create({
    data: {
      briefId: ((await params).id),
      userId: user.id,
      content: content.trim(),
    },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });

  await prisma.event.create({
    data: {
      briefId: ((await params).id),
      userId: user.id,
      type: "NOTE_ADDED",
      data: { noteId: note.id },
    },
  });

  broadcastSSE("brief:note", { briefId: ((await params).id), note });

  return NextResponse.json(note, { status: 201 });
}
