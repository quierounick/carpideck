import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const cutPlan = await prisma.cutPlan.findFirst({
      where,
      include: {
        project: { select: { id: true, name: true, client: { select: { id: true, name: true } } } },
        sheets: {
          orderBy: { index: "asc" },
          include: {
            material: { select: { id: true, name: true, sku: true, costPrice: true } },
            pieces: { orderBy: { createdAt: "asc" } },
            offcuts: { where: { status: "DISPONIBLE" } },
          },
        },
      },
    });

    if (!cutPlan) {
      return NextResponse.json({ error: "Plan de corte no encontrado" }, { status: 404 });
    }

    return NextResponse.json(cutPlan);
  } catch (error) {
    console.error("GET /api/cutting/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { name, status } = body;

    const cutPlan = await prisma.cutPlan.update({
      where,
      data: { name, status },
    });

    return NextResponse.json(cutPlan);
  } catch (error) {
    console.error("PATCH /api/cutting/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    // Verificar que existe
    const cutPlan = await prisma.cutPlan.findFirst({ where });
    if (!cutPlan) {
      return NextResponse.json({ error: "Plan de corte no encontrado" }, { status: 404 });
    }

    // Eliminar en cascada (sheets, pieces, offcuts se eliminan por onDelete: Cascade)
    await prisma.cutPlan.delete({ where });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/cutting/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
