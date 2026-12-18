import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";
import { consumeCutPlanStock } from "@/lib/stock";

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
    if (!can(session.user, "cutting:view")) return forbidden();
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

    const totalCost = canViewFinancials(session.user)
      ? (cutPlan.sheets ?? []).reduce((sum: number, sh: any) => sum + (sh.cost || 0), 0)
      : null;
    if (!canViewFinancials(session.user)) {
      const plan: any = cutPlan;
      return NextResponse.json({
        ...plan,
        totalCost,
        sheets: (plan.sheets ?? []).map(({ cost, material, ...sheet }: any) => ({
          ...sheet,
          material: material
            ? (({ costPrice: _c, ...m }: any) => m)(material)
            : material,
        })),
      });
    }

    return NextResponse.json({ ...cutPlan, totalCost });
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
    if (!can(session.user, "cutting:edit")) return forbidden();
    const { id } = await params;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { name, status } = body;
    if (status && !["BORRADOR", "OPTIMIZADO", "APROBADO", "EN_PRODUCCION", "COMPLETADO"].includes(status)) {
      return NextResponse.json({ error: "Estado no válido" }, { status: 400 });
    }

    const existing = await prisma.cutPlan.findFirst({ where });
    if (!existing) {
      return NextResponse.json({ error: "Plan de corte no encontrado" }, { status: 404 });
    }

    // Aprobar el plan = los tableros salen del stock automáticamente
    // (una sola vez, guarda stockConsumedAt).
    const approving = status && ["APROBADO", "EN_PRODUCCION", "COMPLETADO"].includes(status);
    const result = await prisma.$transaction(async (tx) => {
      const cutPlan = await tx.cutPlan.update({
        where: { id: existing.id },
        data: { name: name ?? existing.name, status: status ?? existing.status },
      });
      const stock = approving
        ? await consumeCutPlanStock(tx, existing.id, session.user.id)
        : { applied: false, balances: [] };
      return { cutPlan, stock };
    });

    return NextResponse.json({
      ...result.cutPlan,
      stockConsumed: result.stock.applied,
      stockBalances: result.stock.balances,
    });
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
    if (!can(session.user, "cutting:edit")) return forbidden();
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
