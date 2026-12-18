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
    if (!(can(session.user, "suppliers:view") || can(session.user, "purchasing:view"))) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { nif: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
        include: {
          _count: {
            select: { purchaseOrders: true, deliveryNotes: true },
          },
          deliveryNotes: {
            orderBy: { date: "desc" },
            take: 10,
            include: {
              lines: true,
              supplier: { select: { name: true } },
              project: { select: { name: true } },
            },
          },
        },
      }),
      prisma.supplier.count({ where }),
    ]);

    const visibleSuppliers = canViewFinancials(session.user)
      ? suppliers
      : suppliers.map((s: any) => ({
          ...s,
          deliveryNotes: (s.deliveryNotes ?? []).map(({ total, paymentStatus, paidAt, lines, ...note }: any) => ({
            ...note,
            lines: (lines ?? []).map(({ costPrice, ...line }: any) => line),
          })),
        }));

    return NextResponse.json({
      suppliers: visibleSuppliers,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/suppliers error:", error);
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
    if (!can(session.user, "suppliers:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { name, nif, contact, deliveryDays, email, phone, address } = body;

    if (!name) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const supplier = await prisma.supplier.create({
      data: {
        organizationId: targetOrgId,
        name,
        nif,
        contact,
        deliveryDays: deliveryDays || 7,
        email,
        phone,
        address,
      },
      include: {
        _count: {
          select: { purchaseOrders: true, deliveryNotes: true },
        },
      },
    });

    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    console.error("POST /api/suppliers error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}