import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "stock:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
      ];
    }
    if (type) where.type = type;

    const [materials, total] = await Promise.all([
      prisma.material.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          sku: true,
          type: true,
          unit: true,
          width: true,
          height: true,
          thickness: true,
          minStock: true,
          stocks: { select: { quantity: true } },
          // Precios solo para roles con acceso a cifras; el taller ve cantidades.
          ...(canViewFinancials(session.user) ? { costPrice: true, salePrice: true } : {}),
          description: true,
        },
      }),
      prisma.material.count({ where }),
    ]);

    // Cantidad en stock (suma de almacenes) para cada material.
    const withStock = materials.map(({ stocks, ...m }: any) => ({
      ...m,
      stock: (stocks ?? []).reduce((sum: number, st: any) => sum + st.quantity, 0),
    }));

    return NextResponse.json({
      materials: withStock,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/materials error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "stock:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { name, sku, type, unit, minStock, costPrice, salePrice, description } = body;

    if (!name || !type) {
      return NextResponse.json({ error: "Nombre y tipo son obligatorios" }, { status: 400 });
    }

    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const material = await prisma.material.create({
      data: {
        organizationId: targetOrgId,
        name,
        sku,
        type,
        unit: unit || "UD",
        minStock: minStock || 0,
        costPrice: costPrice || 0,
        salePrice: salePrice || 0,
        description,
      },
    });

    return NextResponse.json(material, { status: 201 });
  } catch (error) {
    console.error("POST /api/materials error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}