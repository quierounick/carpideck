import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";
import { ensureMainWarehouse } from "@/lib/stock";

// Movimientos de stock: listado reciente y entrada/salida manual.
// Las entradas automáticas vienen del albarán de proveedor y las
// salidas automáticas de aprobar un plan de corte (ver lib/stock.ts).

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    if (!can(session.user, "stock:view")) return forbidden();
    const { organizationId, role } = session.user;

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
    const materialId = searchParams.get("materialId");

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (materialId) where.materialId = materialId;

    const movements = await prisma.stockMovement.findMany({
      where,
      orderBy: { date: "desc" },
      take: limit,
      include: {
        material: { select: { id: true, name: true, sku: true, unit: true } },
        user: { select: { name: true } },
      },
    });

    return NextResponse.json({ movements });
  } catch (error) {
    console.error("GET /api/stock/movements error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    if (!can(session.user, "stock:movements")) return forbidden();
    const { organizationId, role, id: userId } = session.user;

    const body = await request.json();
    const { materialId, quantity, type = "ENTRADA", reference, costPrice } = body;
    const qty = Number(quantity);
    if (!materialId || !qty || Number.isNaN(qty)) {
      return NextResponse.json({ error: "Material y cantidad son obligatorios" }, { status: 400 });
    }
    if (!["ENTRADA", "SALIDA", "AJUSTE", "CONSUMO"].includes(type)) {
      return NextResponse.json({ error: "Tipo de movimiento no válido" }, { status: 400 });
    }
    // La cantidad se guarda con signo: entradas positivas, salidas negativas.
    const signed = type === "ENTRADA" ? Math.abs(qty) : type === "AJUSTE" ? qty : -Math.abs(qty);

    const material = await prisma.material.findFirst({
      where: role === "SUPER_ADMIN" ? { id: materialId } : { id: materialId, organizationId: organizationId! },
    });
    if (!material) return NextResponse.json({ error: "Material no encontrado" }, { status: 404 });

    const result = await prisma.$transaction(async (tx) => {
      const warehouse = await ensureMainWarehouse(tx, material.organizationId);
      const stock = await tx.stock.upsert({
        where: { warehouseId_materialId: { warehouseId: warehouse.id, materialId } },
        update: { quantity: { increment: signed } },
        create: { warehouseId: warehouse.id, materialId, quantity: signed },
      });
      const movement = await tx.stockMovement.create({
        data: {
          organizationId: material.organizationId,
          materialId,
          type,
          quantity: signed,
          reference: reference || null,
          referenceType: "MANUAL",
          userId,
        },
      });
      // Coste medio ponderado si la entrada trae coste y el rol ve cifras.
      if (type === "ENTRADA" && Number(costPrice) > 0 && canViewFinancials(session.user)) {
        const previous = stock.quantity - signed;
        const newCost =
          stock.quantity > 0
            ? (previous * material.costPrice + signed * Number(costPrice)) / stock.quantity
            : Number(costPrice);
        await tx.material.update({ where: { id: materialId }, data: { costPrice: newCost } });
      }
      return { movement, stock: stock.quantity };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/stock/movements error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
