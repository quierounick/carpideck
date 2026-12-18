import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

export async function PATCH(request: NextRequest) {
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

    const org = await prisma.organization.update({
      where: { id: organizationId! },
      data: body,
    });

    return NextResponse.json(org);
  } catch (error) {
    console.error("PATCH /api/config/organization error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}