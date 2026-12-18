import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

// Fase de pago del albarán de proveedor: PENDIENTE <-> PAGADO.
// Solo quien tiene purchasing:pay (el gerente por rol) puede cambiarla.

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; noteId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    if (!can(session.user, "purchasing:pay")) return forbidden();

    const { organizationId, role } = session.user;
    const { id: supplierId, noteId } = await params;
    const body = await request.json();
    const paymentStatus = body.paymentStatus;
    if (!["PENDIENTE", "PAGADO"].includes(paymentStatus)) {
      return NextResponse.json({ error: "paymentStatus debe ser PENDIENTE o PAGADO" }, { status: 400 });
    }

    const where =
      role === "SUPER_ADMIN"
        ? { id: noteId, supplierId }
        : { id: noteId, supplierId, organizationId: organizationId! };
    const note = await prisma.supplierDeliveryNote.findFirst({ where });
    if (!note) return NextResponse.json({ error: "Albarán no encontrado" }, { status: 404 });

    const updated = await prisma.supplierDeliveryNote.update({
      where: { id: note.id },
      data: {
        paymentStatus,
        paidAt: paymentStatus === "PAGADO" ? new Date() : null,
      },
      include: { lines: { include: { material: { select: { id: true, name: true, sku: true } } } } },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH supplier delivery note payment error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
