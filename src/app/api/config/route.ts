import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    // SUPER_ADMIN can specify org via query param
    const targetOrgId = role === "SUPER_ADMIN" 
      ? new URL(request.url).searchParams.get("orgId") || organizationId
      : organizationId;

    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const org = await prisma.organization.findUnique({
      where: { id: targetOrgId },
      include: {
        vatRates: { where: { active: true }, orderBy: { rate: "asc" } },
        invoiceSeries: { where: { active: true }, orderBy: { code: "asc" } },
      },
    });

    if (!org) {
      return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    }

    return NextResponse.json({
      organization: {
        id: org.id,
        name: org.name,
        nif: org.nif,
        address: org.address,
        logoUrl: org.logoUrl,
      },
      vatRates: org.vatRates,
      invoiceSeries: org.invoiceSeries,
    });
  } catch (error) {
    console.error("GET /api/config error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}