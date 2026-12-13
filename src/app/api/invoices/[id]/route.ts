import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { organizationId, role } = session.user;
    const { id } = params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const invoice = await prisma.invoice.findFirst({ where });
    if (!invoice) return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });

    await prisma.invoice.delete({ where: { id } });

    return NextResponse.json({ message: "Factura eliminada" });
  } catch (error) {
    console.error("[DELETE /api/invoices/id]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}