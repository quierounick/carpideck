import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { can, forbidden } from "@/lib/rbac";

const createInvoiceSchema = z.object({
  projectId: z.string().min(1, "Proyecto obligatorio"),
  clientId: z.string().min(1, "Cliente obligatorio"),
  quoteId: z.string().optional(),
  deliveryNoteId: z.string().optional(),
  series: z.string().default("A"),
  date: z.string().optional(),
  lines: z.array(z.object({
    concept: z.string().min(1),
    quantity: z.number().positive(),
    price: z.number().nonnegative(),
    vat: z.number().nonnegative(),
  })).min(1, "Al menos una línea"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { organizationId, role } = session.user;
    if (!can(session.user, "billing:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50");
    const page = parseInt(searchParams.get("page") || "1");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (status) where.status = status;

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, nif: true } },
          project: { select: { id: true, name: true } },
          lines: true,
        },
        orderBy: { date: "desc" },
        take: limit,
        skip,
      }),
      prisma.invoice.count({ where }),
    ]);

    return NextResponse.json({ invoices, total, page, limit });
  } catch (error) {
    console.error("[GET /api/invoices]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * DELETE = anular, nunca borrar (ver /api/invoices/[id]).
 * Se acepta el id como ?id= por compatibilidad; la ruta canónica es
 * DELETE /api/invoices/[id].
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { organizationId, role } = session.user;
    if (!can(session.user, "billing:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requerido (?id=)" }, { status: 400 });

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const invoice = await prisma.invoice.findFirst({ where });
    if (!invoice) return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });

    if (invoice.status === "ANULADA") {
      return NextResponse.json({ error: "La factura ya está anulada" }, { status: 409 });
    }

    const annulled = await prisma.invoice.update({
      where: { id },
      data: { status: "ANULADA" },
    });

    return NextResponse.json({ message: "Factura anulada", invoice: annulled });
  } catch (error) {
    console.error("[DELETE /api/invoices]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { organizationId, role } = session.user;
    if (!can(session.user, "billing:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await req.json();
    const data = createInvoiceSchema.parse(body);

    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) return NextResponse.json({ error: "Organización requerida" }, { status: 400 });

    // Verificar que el cliente pertenece a la organización
    const client = await prisma.client.findFirst({
      where: { id: data.clientId, organizationId: targetOrgId },
    });
    if (!client) return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });

    // Verificar proyecto
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, organizationId: targetOrgId },
    });
    if (!project) return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });

    // Obtener siguiente número de serie
    const seriesConfig = await prisma.invoiceSeries.findFirst({
      where: { organizationId: targetOrgId, code: data.series, active: true },
    });
    if (!seriesConfig) return NextResponse.json({ error: "Serie no configurada" }, { status: 400 });

    const nextNumber = seriesConfig.currentNumber + 1;
    const invoiceNumber = `${seriesConfig.prefix || ""}${nextNumber.toString().padStart(6, "0")}`;

    // Calcular totales
    const base = data.lines.reduce((sum, l) => sum + l.quantity * l.price, 0);
    const vat = data.lines.reduce((sum, l) => sum + l.quantity * l.price * (l.vat / 100), 0);
    const total = base + vat;

    // Crear factura en transacción
    const invoice = await prisma.$transaction(async (tx) => {
      // Actualizar contador de serie
      await tx.invoiceSeries.update({
        where: { id: seriesConfig.id },
        data: { currentNumber: nextNumber },
      });

      // Crear factura
      return tx.invoice.create({
        data: {
          organizationId: targetOrgId,
          projectId: data.projectId,
          clientId: data.clientId,
          quoteId: data.quoteId,
          deliveryNoteId: data.deliveryNoteId,
          number: invoiceNumber,
          series: data.series,
          date: data.date ? new Date(data.date) : new Date(),
          base,
          vat,
          total,
          status: "EMITIDA",
          lines: {
            create: data.lines.map((l) => ({
              concept: l.concept,
              quantity: l.quantity,
              price: l.price,
              vat: l.vat,
            })),
          },
        },
        include: {
          client: true,
          project: true,
          lines: true,
        },
      });
    });

    // Si viene de presupuesto, marcar como ACEPTADO
    if (data.quoteId) {
      await prisma.quote.update({
        where: { id: data.quoteId },
        data: { status: "ACEPTADO" },
      });
    }

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error("[POST /api/invoices]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}