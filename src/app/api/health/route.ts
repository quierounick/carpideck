import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

export async function GET() {
  try {
    // Check DB connection
    const dbOk = await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      db: dbOk ? "connected" : "disconnected",
      version: process.env.npm_package_version || "1.0.0",
    });
  } catch {
    return NextResponse.json(
      { status: "error", timestamp: new Date().toISOString(), db: "disconnected" },
      { status: 503 }
    );
  }
}
