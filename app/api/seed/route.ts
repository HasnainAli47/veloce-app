export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";

export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Seeding disabled in production" }, { status: 403 });
  }

  const admin = await prisma.user.upsert({
    where: { email: "admin@veloce.dev" },
    update: {},
    create: {
      email: "admin@veloce.dev",
      password: await bcrypt.hash("admin123", 10),
      name: "Admin User",
      role: "ADMIN",
    },
  });

  const reviewer = await prisma.user.upsert({
    where: { email: "reviewer@veloce.dev" },
    update: {},
    create: {
      email: "reviewer@veloce.dev",
      password: await bcrypt.hash("reviewer123", 10),
      name: "Reviewer User",
      role: "REVIEWER",
    },
  });

  return NextResponse.json({
    message: "Seeded successfully",
    credentials: {
      admin: { email: "admin@veloce.dev", password: "admin123", role: "ADMIN" },
      reviewer: { email: "reviewer@veloce.dev", password: "reviewer123", role: "REVIEWER" },
    },
  });
}
