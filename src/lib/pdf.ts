import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";
import { formatInvoiceNumber } from "@/lib/utils";

export async function generateQuotePDF({ quote, company, client, lines, watermark }: any) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const { width, height } = page.getSize();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  if (watermark) {
    page.drawText("BORRADOR", { x: width / 2 - 60, y: height / 2, size: 60, color: rgb(0.8, 0.8, 0.8), rotate: degrees(-45), font: bold });
  }

  // Company header
  page.drawText(company?.name || "Empresa", { x: 50, y: height - 50, size: 16, color: rgb(0, 0, 0), font: bold });
  if (company?.nif) page.drawText(`NIF: ${company.nif}`, { x: 50, y: height - 70, size: 10, color: rgb(0.4, 0.4, 0.4) });

  // Title
  page.drawText(`PRESUPUESTO ${quote?.number || "SIN NÚMERO"}`, { x: 50, y: height - 100, size: 18, color: rgb(0.1, 0.4, 0.1), font: bold });

  // Client info
  page.drawText(`Cliente: ${client?.name || "Sin cliente"}`, { x: 50, y: height - 140, size: 11, font: bold });
  if (client?.nif) page.drawText(`NIF: ${client.nif}`, { x: 50, y: height - 155, size: 10 });

  // Lines header
  let y = height - 180;
  page.drawText("CONCEPTO", { x: 50, y, size: 9, font: bold });
  page.drawText("CANTIDAD", { x: 290, y, size: 9, font: bold });
  page.drawText("P. UNIT", { x: 370, y, size: 9, font: bold });
  page.drawText("TOTAL", { x: 470, y, size: 9, font: bold });

  // Lines
  y -= 20;
  let subtotal = 0, vat = 0;
  for (const line of lines || []) {
    const quantity = Number(line.quantity) || 1;
    const price = Number(line.price) || 0;
    const total = quantity * price;
    subtotal += total;
    vat += total * (Number(line.vat) || 21) / 100;
    page.drawText(line.concept || "Concepto", { x: 50, y, size: 9, maxWidth: 200 });
    page.drawText(`${quantity} ${line.unit || "UD"}`, { x: 290, y, size: 9 });
    page.drawText(`${price.toFixed(2)} €`, { x: 370, y, size: 9 });
    page.drawText(`${total.toFixed(2)} €`, { x: 470, y, size: 9 });
    y -= 15;
  }

  // Totales desde las líneas (mismo cálculo que al guardar el presupuesto)
  y -= 10;
  page.drawText(`Subtotal: ${subtotal.toFixed(2)} €`, { x: 350, y, size: 10 });
  page.drawText(`IVA (${quote?.vatRate ?? 21}%): ${vat.toFixed(2)} €`, { x: 440, y, size: 10 });
  page.drawText(`TOTAL: ${(subtotal + vat).toFixed(2)} €`, { x: 350, y: y - 15, size: 12, color: rgb(0, 0.4, 0), font: bold });

  return new Uint8Array(await pdf.save());
}

export async function generateInvoicePDF({ invoice, company, client, lines }: any) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawText(company.name, { x: 50, y: 795, size: 14, font: bold });
  page.drawText(`FACTURA ${formatInvoiceNumber(invoice.series, invoice.number)}`, { x: 50, y: 770, size: 16, font: bold });
  page.drawText(`Cliente: ${client.name}`, { x: 50, y: 730, size: 11, font: bold });
  if (client.nif) page.drawText(`NIF: ${client.nif}`, { x: 50, y: 745, size: 10 });

  let y = 710;
  for (const line of lines) {
    const total = line.quantity * line.price;
    page.drawText(line.concept, { x: 50, y, size: 9, maxWidth: 200 });
    page.drawText(`${total.toFixed(2)} €`, { x: 470, y, size: 9 });
    y -= 15;
  }

  y -= 10;
  page.drawText(`Base: ${invoice.base.toFixed(2)} €`, { x: 380, y, size: 10 });
  page.drawText(`IVA: ${invoice.vat.toFixed(2)} €`, { x: 470, y, size: 10 });
  page.drawText(`TOTAL: ${invoice.total.toFixed(2)} €`, { x: 380, y: y - 15, size: 12, color: rgb(0, 0.4, 0), font: bold });

  return new Uint8Array(await pdf.save());
}

export async function generateDeliveryNotePDF({ deliveryNote, company, client, project, lines }: any) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawText(company.name, { x: 50, y: 795, size: 14, font: bold });
  page.drawText(`ALBARÁN DE SALIDA ${deliveryNote.number}`, { x: 50, y: 770, size: 16, font: bold });
  page.drawText(`Cliente: ${client.name}`, { x: 50, y: 730, size: 11, font: bold });
  page.drawText(`Proyecto: ${project?.name || 'N/A'}`, { x: 50, y: 745, size: 10 });

  let y = 710;
  page.drawText("CONCEPTO", { x: 50, y, size: 9, font: bold });
  page.drawText("CANTIDAD", { x: 350, y, size: 9, font: bold });
  y -= 20;
  for (const line of lines || []) {
    page.drawText(line.concept || "Concepto", { x: 50, y, size: 9, maxWidth: 280 });
    page.drawText(`${line.quantity ?? 1} ${line.unit || "UD"}`, { x: 350, y, size: 9 });
    y -= 15;
  }

  return new Uint8Array(await pdf.save());
}

export async function generateCutPlanPDF({ cutPlan, company, project }: any) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawText(company.name, { x: 50, y: 795, size: 14, font: bold });
  page.drawText(`PLAN DE CORTE: ${cutPlan.name}`, { x: 50, y: 770, size: 16, font: bold });
  page.drawText(`Proyecto: ${project?.name || 'N/A'}`, { x: 50, y: 745, size: 11 });
  page.drawText(`Eficiencia: ${(cutPlan.efficiency || 0)}%`, { x: 50, y: 730, size: 11 });
  page.drawText(`Chapas: ${cutPlan.sheetsCount || 0}`, { x: 50, y: 715, size: 11 });

  return new Uint8Array(await pdf.save());
}