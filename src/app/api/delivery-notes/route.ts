import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";

const createDeliveryNoteSchema = z.object({
  projectId: z.string().min(1, "Proyecto obligatorio"),
  clientId: z.string().min(1, "Cliente obligatorio"),
  number: z.string().min(1, "Número obligatorio"),
  date: z.string().optional(),
  lines: z.array(z.object({
    concept: z.string().min(1),
    quantity: z.number().positive(),
    unit: z.string().default("UD"),
    price: z.number().nonnegative(),
  })).min(1, "Al menos una línea"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const orgId = session.user.organizationId!;
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");

    // Buscador unificado de albaranes (menú Albaranes): salida + proveedor.
    // Cada tipo exige su permiso; los importes y la fase de pago solo los
    // ve quien puede ver finanzas (el carpintero no).
    if (scope === "all") {
      const canSales = can(session.user, "billing:view");
      const canSupplier = can(session.user, "purchasing:view");
      if (!canSales && !canSupplier) return forbidden();
      const seeMoney = canViewFinancials(session.user);

      const q = (searchParams.get("q") || "").trim();
      const type = searchParams.get("type") || "todos"; // todos | salida | proveedor
      const paymentStatus = searchParams.get("paymentStatus") || "";
      const from = searchParams.get("from");
      const to = searchParams.get("to");
      const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
      const dateFilter: any = {};
      if (from) dateFilter.gte = new Date(from);
      if (to) { const d = new Date(to); d.setHours(23, 59, 59, 999); dateFilter.lte = d; }
      const hasDate = Object.keys(dateFilter).length > 0;
      const contains = { contains: q, mode: "insensitive" as const };

      const items: any[] = [];

      if (canSales && type !== "proveedor" && !paymentStatus) {
        const where: any = { organizationId: orgId };
        if (hasDate) where.date = dateFilter;
        if (q) where.OR = [
          { number: contains },
          { client: { name: contains } },
          { project: { name: contains } },
        ];
        const notes = await prisma.deliveryNote.findMany({
          where,
          include: {
            client: { select: { id: true, name: true, nif: true } },
            project: { select: { id: true, name: true } },
            lines: true,
          },
          orderBy: { date: "desc" },
          take: limit,
        });
        for (const n of notes) {
          items.push({
            id: n.id, kind: "salida", number: n.number, date: n.date, status: n.status,
            partyName: n.client.name, partyLabel: "Cliente",
            projectName: n.project.name, client: n.client, project: n.project,
            total: seeMoney ? n.lines.reduce((sum, l) => sum + l.quantity * l.price, 0) : null,
            lines: n.lines.map((l) => ({
              id: l.id, concept: l.concept, quantity: l.quantity, unit: l.unit,
              price: seeMoney ? l.price : null,
            })),
          });
        }
      }

      if (canSupplier && type !== "salida") {
        const where: any = { organizationId: orgId };
        if (hasDate) where.date = dateFilter;
        if (paymentStatus && seeMoney) where.paymentStatus = paymentStatus;
        if (q) where.OR = [
          { number: contains },
          { supplier: { name: contains } },
          { project: { name: contains } },
          { lines: { some: { supplierDescription: contains } } },
        ];
        const notes = await prisma.supplierDeliveryNote.findMany({
          where,
          include: {
            supplier: { select: { id: true, name: true } },
            project: { select: { id: true, name: true } },
            lines: { include: { material: { select: { id: true, name: true, sku: true, unit: true } } } },
          },
          orderBy: { date: "desc" },
          take: limit,
        });
        for (const n of notes) {
          items.push({
            id: n.id, kind: "proveedor", number: n.number, date: n.date, status: n.status,
            partyName: n.supplier.name, partyLabel: "Proveedor", supplierId: n.supplierId,
            projectName: n.project?.name ?? null,
            stockAppliedAt: n.stockAppliedAt,
            total: seeMoney ? n.total : null,
            paymentStatus: seeMoney ? n.paymentStatus : null,
            paidAt: seeMoney ? n.paidAt : null,
            lines: n.lines.map((l) => ({
              id: l.id,
              concept: l.supplierDescription || l.material?.name || "",
              quantity: l.quantity,
              unit: l.material?.unit ?? "UD",
              price: seeMoney ? l.costPrice : null,
            })),
          });
        }
      }

      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      return NextResponse.json({
        deliveryNotes: items.slice(0, limit),
        total: items.length,
        canSales, canSupplier, seeMoney,
        canCreateSales: can(session.user, "billing:create"),
        canPay: can(session.user, "purchasing:pay"),
      });
    }

    if (!can(session.user, "billing:view")) return forbidden();
    const status = searchParams.get("status");
    const projectId = searchParams.get("projectId");
    const clientId = searchParams.get("clientId");
    const limit = parseInt(searchParams.get("limit") || "50");
    const page = parseInt(searchParams.get("page") || "1");
    const skip = (page - 1) * limit;

    const where: any = { organizationId: orgId! };
    if (status) where.status = status;
    if (projectId) where.projectId = projectId;
    if (clientId) where.clientId = clientId;

    const [deliveryNotes, total] = await Promise.all([
      prisma.deliveryNote.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, nif: true } },
          project: { select: { id: true, name: true } },
          invoice: { select: { id: true, number: true, series: true } },
          lines: true,
        },
        orderBy: { date: "desc" },
        take: limit,
        skip,
      }),
      prisma.deliveryNote.count({ where }),
    ]);

    return NextResponse.json({ deliveryNotes, total, page, limit });
  } catch (error) {
    console.error("[GET /api/delivery-notes]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    if (!can(session.user, "billing:create")) return forbidden();

    const orgId = session.user.organizationId!;
    const body = await req.json();
    const data = createDeliveryNoteSchema.parse(body);

    // Verificar cliente
    const client = await prisma.client.findFirst({
      where: { id: data.clientId, organizationId: orgId! },
    });
    if (!client) return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });

    // Verificar proyecto
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, organizationId: orgId! },
    });
    if (!project) return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });

    // Verificar número único
    const existing = await prisma.deliveryNote.findFirst({
      where: { organizationId: orgId!, number: data.number },
    });
    if (existing) return NextResponse.json({ error: "Número de albarán ya existe" }, { status: 400 });

    const deliveryNote = await prisma.deliveryNote.create({
      data: {
        organizationId: orgId!,
        projectId: data.projectId,
        clientId: data.clientId,
        number: data.number,
        date: data.date ? new Date(data.date) : new Date(),
        status: "BORRADOR",
        lines: {
          create: data.lines.map((l) => ({
            concept: l.concept,
            quantity: l.quantity,
            unit: l.unit || "UD",
            price: l.price || 0,
          })),
        },
      },
      include: { client: true, project: true, lines: true },
    });

    return NextResponse.json({ deliveryNote }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error("[POST /api/delivery-notes]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}