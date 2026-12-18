import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQuotePDF, generateDeliveryNotePDF, generateInvoicePDF, generateCutPlanPDF } from "@/lib/pdf";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, type Permission } from "@/lib/rbac";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { organizationId, role } = session.user;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    if (!type || !id) {
      return NextResponse.json({ error: "Faltan parámetros: type, id" }, { status: 400 });
    }

    // Cada documento exige su permiso: presupuesto/factura/albarán llevan
    // precios; el plan de corte es de taller.
    const pdfPermission: Record<string, Permission> = {
      "quote": "quotes:pdf",
      "invoice": "billing:view",
      "delivery-note": "billing:view",
      "cut-plan": "cutting:pdf",
    };
    const needed = pdfPermission[type];
    if (needed && !can(session.user, needed)) return forbidden();

    // SUPER_ADMIN can specify org via query param
    const targetOrgId = role === "SUPER_ADMIN" 
      ? searchParams.get("orgId") || organizationId 
      : organizationId;

    // SUPER_ADMIN doesn't need organization - can access any
    if (!targetOrgId && role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    // For SUPER_ADMIN, if no orgId provided, use first available organization
    let org;
    if (role === "SUPER_ADMIN" && !targetOrgId) {
      org = await prisma.organization.findFirst();
      if (!org) return NextResponse.json({ error: "No hay organizaciones disponibles" }, { status: 404 });
    } else if (targetOrgId) {
      org = await prisma.organization.findUnique({ where: { id: targetOrgId } });
      if (!org) return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    } else {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    let pdfBuffer: Uint8Array;
    let filename: string;

    const where = (id: string) => role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    switch (type) {
      case "quote": {
        const quote = await prisma.quote.findFirst({
          where: where(id),
          include: { client: true, lines: { orderBy: { sortOrder: "asc" } } },
        });
        if (!quote) return NextResponse.json({ error: "Presupuesto no encontrado" }, { status: 404 });
        if (!quote.client) return NextResponse.json({ error: "Presupuesto sin cliente" }, { status: 400 });

        console.log("[PDF] Generating quote PDF:", { quoteId: quote.id, number: quote.number, linesCount: quote.lines.length, client: quote.client.name });

        try {
          pdfBuffer = await generateQuotePDF({
            quote,
            company: { name: org.name, nif: org.nif || "", address: org.address || "" },
            client: quote.client,
            lines: quote.lines.map(l => ({
              concept: l.description,
              price: l.unitPrice,
              quantity: l.quantity,
              unit: l.unit,
              vat: quote.vatRate ?? 21,
            })),
            watermark: quote.status === "BORRADOR",
          });
        } catch (pdfError) {
          console.error("[PDF] Error generating quote PDF:", pdfError);
          return NextResponse.json({ error: "Error generando PDF del presupuesto: " + (pdfError instanceof Error ? pdfError.message : "Error desconocido") }, { status: 500 });
        }
        filename = `Presupuesto_${quote.number}.pdf`;
        break;
      }

      case "delivery-note": {
        const dn = await prisma.deliveryNote.findFirst({
          where: where(id),
          include: { client: true, project: true, lines: true },
        });
        if (!dn) return NextResponse.json({ error: "Albarán no encontrado" }, { status: 404 });

        const lines = dn.lines.length > 0
          ? dn.lines.map((l) => ({ id: l.id, concept: l.concept, quantity: l.quantity, unit: l.unit }))
          : [{ id: "1", concept: "Materiales según proyecto", quantity: 1, unit: "LOTE" }];

        pdfBuffer = await generateDeliveryNotePDF({
          deliveryNote: dn,
          company: { name: org.name, nif: org.nif, address: org.address },
          client: dn.client,
          project: dn.project,
          lines,
        });
        filename = `Albaran_${dn.number}.pdf`;
        break;
      }

      case "invoice": {
        const invoice = await prisma.invoice.findFirst({
          where: where(id),
          include: { client: true, lines: true },
        });
        if (!invoice) return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });

        pdfBuffer = await generateInvoicePDF({
          invoice,
          company: { name: org.name, nif: org.nif, address: org.address },
          client: invoice.client,
          lines: invoice.lines,
        });
        filename = `Factura_${invoice.number.startsWith(`${invoice.series}-`) ? invoice.number : `${invoice.series}-${invoice.number}`}.pdf`;
        break;
      }

      case "cut-plan": {
        const cutPlan = await prisma.cutPlan.findFirst({
          where: where(id),
          include: {
            project: true,
            sheets: { include: { pieces: true, offcuts: true, material: true } },
          },
        });
        if (!cutPlan) return NextResponse.json({ error: "Plan de corte no encontrado" }, { status: 404 });

        pdfBuffer = await generateCutPlanPDF({
          cutPlan,
          company: { name: org.name, nif: org.nif, address: org.address },
          project: cutPlan.project,
        });
        filename = `PlanCorte_${cutPlan.name.replace(/\s+/g, "_")}.pdf`;
        break;
      }

      default:
        return NextResponse.json({ error: "Tipo no soportado" }, { status: 400 });
    }

    const base64 = Buffer.from(pdfBuffer).toString("base64");
    return NextResponse.json({ success: true, filename, base64 });
  } catch (error) {
    console.error("[API/PDF] Error:", error);
    return NextResponse.json({ error: "Error generando PDF" }, { status: 500 });
  }
}