import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { can, forbidden } from "@/lib/rbac";

const convertSchema = z.object({
  series: z.string().default("A"),
  date: z.string().optional(),
  lines: z.array(z.object({
    quoteLineId: z.string(),
    concept: z.string(),
    quantity: z.number().positive(),
    price: z.number().nonnegative(),
    vat: z.number().nonnegative(),
  })).min(1),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    if (!can(session.user, "billing:create")) return forbidden();
    const orgId = session.user.organizationId!;
    const { id: quoteId } = await params;
    const body = await req.json();
    const data = convertSchema.parse(body);

    // Obtener presupuesto con líneas
    const quote = await prisma.quote.findFirst({
      where: { id: quoteId, organizationId: orgId! },
      include: {
        lines: true,
        client: true,
        project: true,
      },
    });
    if (!quote) return NextResponse.json({ error: "Presupuesto no encontrado" }, { status: 404 });
    if (quote.status !== "ACEPTADO" && quote.status !== "ENVIADO") {
      return NextResponse.json({ error: "Solo se pueden facturar presupuestos ACEPTADO o ENVIADO" }, { status: 400 });
    }

    // Obtener serie
    const seriesConfig = await prisma.invoiceSeries.findFirst({
      where: { organizationId: orgId!, code: data.series, active: true },
    });
    if (!seriesConfig) return NextResponse.json({ error: "Serie no configurada" }, { status: 400 });

    const nextNumber = seriesConfig.currentNumber + 1;
    const invoiceNumber = `${seriesConfig.prefix || ""}${nextNumber.toString().padStart(6, "0")}`;

    // Calcular totales
    const base = data.lines.reduce((sum, l) => sum + l.quantity * l.price, 0);
    const vat = data.lines.reduce((sum, l) => sum + l.quantity * l.price * (l.vat / 100), 0);
    const total = base + vat;

    // Crear factura
    const invoice = await prisma.$transaction(async (tx) => {
      // Actualizar contador de serie
      await tx.invoiceSeries.update({
        where: { id: seriesConfig.id },
        data: { currentNumber: nextNumber },
      });

      return tx.invoice.create({
        data: {
          organizationId: orgId!,
          projectId: (quote as any).projectId ?? null,
          quoteId: quote.id,
          clientId: quote.clientId,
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
        include: { client: true, project: true, lines: true },
      });
    });

    // Actualizar estado presupuesto
    await prisma.quote.update({
      where: { id: quoteId },
      data: { status: "ACEPTADO" },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error("[POST /api/quotes/[id]/convert-to-invoice]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}