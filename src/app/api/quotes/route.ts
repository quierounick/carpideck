import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { QuoteStatus } from "@prisma/client";
import { can, forbidden } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;

    // Presupuestos = datos financieros: el carpintero no los ve.
    if (!can(session.user, "quotes:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as QuoteStatus | null;
    const clientId = searchParams.get("clientId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (status) where.status = status;
    if (clientId) where.clientId = clientId;

    const [quotes, total] = await Promise.all([
      prisma.quote.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, nif: true, email: true } },
          _count: { select: { lines: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.quote.count({ where }),
    ]);

    return NextResponse.json({
      quotes,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/quotes error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role, id: userId } = session.user;

    if (!can(session.user, "quotes:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const {
      clientId,
      date,
      validUntil,
      conditions,
      vatRate = 21,
      lines = [],
    } = body;

    if (!clientId || !lines.length) {
      return NextResponse.json(
        { error: "Cliente y al menos una línea son obligatorios" },
        { status: 400 }
      );
    }

    // Validar cliente pertenece a la organización
    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const client = await prisma.client.findFirst({
      where: { id: clientId, organizationId: targetOrgId },
    });
    if (!client) {
      return NextResponse.json(
        { error: "Cliente no encontrado en esta organización" },
        { status: 400 }
      );
    }

    // Generar número de presupuesto
    const lastQuote = await prisma.quote.findFirst({
      where: { organizationId: targetOrgId },
      orderBy: { createdAt: "desc" },
      select: { number: true },
    });

    let nextNumber = 1;
    if (lastQuote?.number) {
      const match = lastQuote.number.match(/PRES-(\d+)-(\d+)/);
      if (match) {
        const year = new Date().getFullYear();
        const num = parseInt(match[2]);
        if (parseInt(match[1]) === year) {
          nextNumber = num + 1;
        }
      }
    }
    const number = `PRES-${new Date().getFullYear()}-${String(nextNumber).padStart(4, "0")}`;

    // Calcular totales
    const subtotal = lines.reduce((sum: number, l: any) => sum + l.quantity * l.unitPrice, 0);
    const vatAmount = subtotal * (vatRate / 100);
    const total = subtotal + vatAmount;

    const quote = await prisma.quote.create({
      data: {
        organizationId: targetOrgId,
        clientId,
        number,
        status: "BORRADOR",
        date: date ? new Date(date) : new Date(),
        validUntil: validUntil ? new Date(validUntil) : null,
        conditions,
        vatRate,
        total,
        createdById: userId,
        lines: {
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
            total: (l.quantity || 1) * (l.unitPrice || 0),
            sortOrder: idx,
          })),
        },
      },
      include: { lines: true, client: true },
    });

    return NextResponse.json(quote, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/quotes error:", error.message, error.stack);
    return NextResponse.json({ error: "Error interno: " + error.message }, { status: 500 });
  }
}