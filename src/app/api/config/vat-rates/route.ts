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

    const { id, name, rate, isDefault, active } = body;

    // If not a default ID, do upsert
    if (!id.startsWith("default-")) {
      const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
      if (!targetOrgId) {
        return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
      }

      const vatRate = await prisma.vatRate.upsert({
        where: { id },
        update: { name, rate, isDefault, active },
        create: { id, organizationId: targetOrgId, name, rate, isDefault, active },
      });
      return NextResponse.json(vatRate);
    }

    return NextResponse.json({ error: "No se pueden modificar tipos por defecto" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/config/vat-rates error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}