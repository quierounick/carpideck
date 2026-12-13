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

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const supplier = await prisma.supplier.findFirst({
      where,
      include: {
        _count: {
          select: { purchaseOrders: true, deliveryNotes: true },
        },
        purchaseOrders: {
          orderBy: { date: "desc" },
          take: 10,
          include: { lines: { include: { material: true } } },
        },
        deliveryNotes: {
          orderBy: { date: "desc" },
          take: 10,
          include: { lines: { include: { material: true } } },
        },
      },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
    }

    return NextResponse.json(supplier);
  } catch (error) {
    console.error("GET /api/suppliers/[id] error:", error);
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

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { name, nif, contact, deliveryDays, email, phone, address } = body;

    if (!name) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    const supplier = await prisma.supplier.update({
      where,
      data: {
        name,
        nif,
        contact,
        deliveryDays: deliveryDays || 7,
        email,
        phone,
        address,
      },
    });

    return NextResponse.json(supplier);
  } catch (error) {
    console.error("PATCH /api/suppliers/[id] error:", error);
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

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    // Verificar que no tiene pedidos o albaranes
    const poWhere = role === "SUPER_ADMIN" ? { supplierId: id } : { supplierId: id, organizationId: organizationId! };
    const dnWhere = role === "SUPER_ADMIN" ? { supplierId: id } : { supplierId: id, organizationId: organizationId! };
    const [poCount, dnCount] = await Promise.all([
      prisma.purchaseOrder.count({ where: poWhere }),
      prisma.supplierDeliveryNote.count({ where: dnWhere }),
    ]);

    if (poCount > 0 || dnCount > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar: tiene pedidos o albaranes asociados" },
        { status: 400 }
      );
    }

    await prisma.supplier.delete({ where });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/suppliers/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}