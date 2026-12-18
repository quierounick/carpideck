import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:view")) return forbidden();
    const { id } = await params;

    // SUPER_ADMIN can access any client across organizations
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const client = await prisma.client.findFirst({
      where,
      include: { _count: { select: { quotes: true, projects: true } } },
    });

    if (!client) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    return NextResponse.json(client);
  } catch (error) {
    console.error("GET /api/clients/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:edit")) return forbidden();
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { name, nif, email, phone, workAddress, notes } = body;

    const client = await prisma.client.update({
      where,
      data: { name, nif, email, phone, workAddress, notes },
      include: { _count: { select: { quotes: true, projects: true } } },
    });

    return NextResponse.json(client);
  } catch (error) {
    console.error("PATCH /api/clients/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:delete")) return forbidden();
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    await prisma.client.delete({
      where,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/clients/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}