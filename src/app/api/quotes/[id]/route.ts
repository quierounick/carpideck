import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { QuoteStatus } from "@prisma/client";
import { can, forbidden } from "@/lib/rbac";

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
    if (!can(session.user, "quotes:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const quote = await prisma.quote.findFirst({
      where,
      include: {
        client: true,
        lines: { orderBy: { sortOrder: "asc" } },
        project: { select: { id: true, name: true } },
        invoices: { select: { id: true, number: true, status: true } },
      },
    });

    if (!quote) {
      return NextResponse.json({ error: "Presupuesto no encontrado" }, { status: 404 });
    }

    return NextResponse.json(quote);
  } catch (error) {
    console.error("GET /api/quotes/[id] error:", error);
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
    if (!can(session.user, "quotes:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { status, lines, ...rest } = body;

    // Convert date strings to ISO DateTime for Prisma
    const data: any = { ...rest };
    if (data.date && typeof data.date === "string" && data.date.length === 10) {
      data.date = new Date(data.date + "T00:00:00.000Z").toISOString();
    }
    if (data.validUntil && typeof data.validUntil === "string" && data.validUntil.length === 10) {
      data.validUntil = new Date(data.validUntil + "T00:00:00.000Z").toISOString();
    }

    // Verificar que existe
    const existing = await prisma.quote.findFirst({
      where,
      include: { lines: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Presupuesto no encontrado" }, { status: 404 });
    }

    // Si se cambian líneas, recalcular totales
    let total = existing.total;
    let vatRate = existing.vatRate;
    let newLines = existing.lines;

    if (lines) {
      newLines = lines;
      vatRate = body.vatRate ?? existing.vatRate;
      const subtotal = lines.reduce((sum: number, l: any) => sum + l.quantity * l.unitPrice, 0);
      total = subtotal + subtotal * (vatRate / 100);
    }

    // Validar transiciones de estado
    if (status && status !== existing.status) {
      const validTransitions: Record<QuoteStatus, QuoteStatus[]> = {
        BORRADOR: ["ENVIADO", "RECHAZADO"],
        ENVIADO: ["ACEPTADO", "RECHAZADO"],
        ACEPTADO: [],
        RECHAZADO: ["BORRADOR"],
      };
      if (!validTransitions[existing.status]?.includes(status)) {
        return NextResponse.json(
          { error: `Transición inválida de ${existing.status} a ${status}` },
          { status: 400 }
        );
      }
    }

    const quote = await prisma.quote.update({
      where: { id },
      data: {
        ...data,
        status: status || existing.status,
        total,
        vatRate,
        lines:
          lines
            ? {
                deleteMany: {},
                create: lines.map((l: any, idx: number) => ({
                  type: l.type || "PARTIDA",
                  description: l.description,
                  material: l.materialId ? { connect: { id: l.materialId } } : undefined,
                  quantity: l.quantity || 1,
                  unit: l.unit || "UD",
                  unitPrice: l.unitPrice || 0,
                  unitCost: l.unitCost || 0,
                  width: l.width || null,
                  height: l.height || null,
                  sortOrder: idx,
                })),
              }
            : undefined,
      },
      include: { lines: { orderBy: { sortOrder: "asc" } }, client: true },
    });

    return NextResponse.json(quote);
  } catch (error) {
    console.error("PATCH /api/quotes/[id] error:", error);
    return NextResponse.json({ error: "Error interno: " + (error instanceof Error ? error.message : "Error desconocido") }, { status: 500 });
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
    if (!can(session.user, "quotes:delete")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const existing = await prisma.quote.findFirst({
      where,
    });

    if (!existing) {
      return NextResponse.json({ error: "Presupuesto no encontrado" }, { status: 404 });
    }

    // Solo borrar si está en BORRADOR
    if (existing.status !== "BORRADOR") {
      return NextResponse.json(
        { error: "Solo se pueden eliminar presupuestos en borrador" },
        { status: 400 }
      );
    }

    await prisma.quote.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/quotes/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}