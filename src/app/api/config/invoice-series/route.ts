import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "settings:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();

    const { id, code, name, currentNumber, prefix, active } = body;

    // If not a default ID, do upsert
    if (!id.startsWith("default-")) {
      const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
      if (!targetOrgId) {
        return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
      }

      const series = await prisma.invoiceSeries.upsert({
        where: { id },
        update: { code, name, currentNumber, prefix, active },
        create: { id, organizationId: targetOrgId, code, name, currentNumber, prefix, active },
      });
      return NextResponse.json(series);
    }

    return NextResponse.json({ error: "No se pueden modificar series por defecto" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/config/invoice-series error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}