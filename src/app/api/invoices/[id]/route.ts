import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can, forbidden } from "@/lib/rbac";

/**
 * DELETE = anular, nunca borrar.
 *
 * Una factura emitida no se elimina: se anula (estado ANULADA) conservando
 * el registro y su número correlativo, que no se reutiliza. Es lo que exige
 * la inmutabilidad de la numeración de cara a VeriFactu; la corrección de
 * una factura ya enviada al cliente debe hacerse con rectificativa.
 */
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { organizationId, role } = session.user;
    if (!can(session.user, "billing:edit")) return forbidden();
    const { id } = params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const invoice = await prisma.invoice.findFirst({ where });
    if (!invoice) return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });

    if (invoice.status === "ANULADA") {
      return NextResponse.json({ error: "La factura ya está anulada" }, { status: 409 });
    }

    const annulled = await prisma.invoice.update({
      where: { id },
      data: { status: "ANULADA" },
      include: {
        client: { select: { id: true, name: true, nif: true } },
        project: { select: { id: true, name: true } },
        lines: true,
      },
    });

    return NextResponse.json({
      message: "Factura anulada",
      invoice: annulled,
    });
  } catch (error) {
    console.error("[DELETE /api/invoices/id]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
