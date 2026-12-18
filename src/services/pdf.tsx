// PDF Generator - Carpideck
// Usa @react-pdf/renderer con React.createElement (sin JSX) para compatibilidad Next.js 14/15 App Router

import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Font,
  Image,
} from "@react-pdf/renderer";

const h = React.createElement;

// Registrar fuentes (usar las del sistema o incluir TTF)
Font.register({
  family: "Inter",
  fonts: [
    { src: "https://fonts.gstatic.com/s/inter/v19/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", fontWeight: 400 },
    { src: "https://fonts.gstatic.com/s/inter/v19/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", fontWeight: 500 },
    { src: "https://fonts.gstatic.com/s/inter/v19/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", fontWeight: 600 },
    { src: "https://fonts.gstatic.com/s/inter/v19/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", fontWeight: 700 },
  ],
});

Font.register({
  family: "Lora",
  fonts: [
    { src: "https://fonts.gstatic.com/s/lora/v30/0QI6MX1D_JOuGQbT0gvTJPa7877zwKLa.woff2", fontWeight: 400 },
    { src: "https://fonts.gstatic.com/s/lora/v30/0QI6MX1D_JOuGQbT0gvTJPa7877zwKLa.woff2", fontWeight: 500 },
    { src: "https://fonts.gstatic.com/s/lora/v30/0QI6MX1D_JOuGQbT0gvTJPa7877zwKLa.woff2", fontWeight: 600 },
    { src: "https://fonts.gstatic.com/s/lora/v30/0QI6MX1D_JOuGQbT0gvTJPa7877zwKLa.woff2", fontWeight: 700 },
  ],
});

// ============================================
// ESTILOS BASE
// ============================================

const colors = {
  walnut: "#5B4636",
  oak: "#B07B4F",
  amber: "#E8A33D",
  cream: "#F7F3EC",
  graphite: "#2B2622",
  muted: "#9CA3AF",
  border: "#E5E7EB",
  white: "#FFFFFF",
};

const baseStyles = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: colors.white,
    padding: 40,
    fontFamily: "Inter",
    fontSize: 10,
    lineHeight: 1.5,
    color: colors.graphite,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 2,
    borderBottomColor: colors.walnut,
  },
  logo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoIcon: {
    width: 36,
    height: 36,
    backgroundColor: colors.walnut,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  logoText: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.walnut,
    fontFamily: "Lora",
  },
  companyInfo: {
    textAlign: "right",
    fontSize: 9,
    color: colors.muted,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.walnut,
    marginBottom: 20,
    textAlign: "center",
    fontFamily: "Lora",
  },
  subtitle: {
    fontSize: 11,
    color: colors.muted,
    marginBottom: 30,
    textAlign: "center",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.walnut,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 4,
  },
  row: {
    flexDirection: "row",
    marginBottom: 4,
  },
  label: {
    fontWeight: "600",
    width: 100,
    color: colors.graphite,
  },
  value: {
    flex: 1,
    color: colors.graphite,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: colors.walnut,
    color: colors.white,
    padding: 8,
    fontWeight: "600",
    fontSize: 9,
  },
  tableRow: {
    flexDirection: "row",
    padding: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    fontSize: 9,
  },
  tableRowAlt: {
    flexDirection: "row",
    padding: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    fontSize: 9,
    backgroundColor: "#FAFAFA",
  },
  cell: {
    flex: 1,
    paddingHorizontal: 4,
  },
  cellRight: {
    flex: 1,
    paddingHorizontal: 4,
    textAlign: "right",
  },
  cellCenter: {
    flex: 1,
    paddingHorizontal: 4,
    textAlign: "center",
  },
  totals: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalRow: {
    flexDirection: "row",
    marginBottom: 6,
    minWidth: 250,
  },
  totalLabel: {
    fontWeight: "600",
    width: 140,
    textAlign: "right",
    paddingRight: 10,
  },
  totalValue: {
    fontWeight: "600",
    width: 100,
    textAlign: "right",
  },
  totalHighlight: {
    fontWeight: "bold",
    fontSize: 12,
    color: colors.walnut,
    backgroundColor: colors.cream,
    padding: 8,
    borderRadius: 4,
  },
  footer: {
    marginTop: 40,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    fontSize: 8,
    color: colors.muted,
    textAlign: "center",
  },
  conditions: {
    marginTop: 20,
    padding: 15,
    backgroundColor: colors.cream,
    borderRadius: 4,
    fontSize: 9,
    lineHeight: 1.6,
  },
  conditionsTitle: {
    fontWeight: "600",
    color: colors.walnut,
    marginBottom: 8,
  },
  pageNumber: {
    position: "absolute",
    bottom: 30,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 8,
    color: colors.muted,
  },
  watermark: {
    position: "absolute",
    top: "50%",
    left: "50%",
    fontSize: 60,
    color: "#F0EDE8",
    fontWeight: "bold",
    fontFamily: "Lora",
    opacity: 0.15,
    textAlign: "center",
  },
});

// ============================================
// COMPONENTES REUTILIZABLES (con createElement)
// ============================================

interface HeaderProps {
  company: { name: string; nif?: string; address?: string };
  documentType: string;
  number: string;
  date: string;
}

function Header({ company, documentType, number, date }: HeaderProps) {
  return h(View, { style: baseStyles.header },
    h(View, { style: baseStyles.logo },
      h(View, { style: baseStyles.logoIcon },
        h(Text, { style: { color: colors.cream, fontSize: 14, fontWeight: "bold" } }, "C")
      ),
      h(Text, { style: baseStyles.logoText }, "Carpideck")
    ),
    h(View, { style: baseStyles.companyInfo },
      h(Text, { style: { fontWeight: "600", fontSize: 10, color: colors.graphite } }, company.name),
      company.nif && h(Text, {}, `NIF: ${company.nif}`),
      company.address && h(Text, {}, company.address),
      h(Text, {}, `${documentType}: ${number}`),
      h(Text, {}, `Fecha: ${date}`)
    )
  );
}

interface ClientSectionProps {
  client: { name: string; nif?: string; email?: string; phone?: string; workAddress?: string; city?: string; postalCode?: string; province?: string };
  title?: string;
}

function ClientSection({ client, title = "CLIENTE" }: ClientSectionProps) {
  return h(View, { style: baseStyles.section },
    h(Text, { style: baseStyles.sectionTitle }, title),
    h(View, { style: baseStyles.row },
      h(Text, { style: baseStyles.label }, "Nombre:"),
      h(Text, { style: baseStyles.value }, client.name)
    ),
    client.nif && h(View, { style: baseStyles.row },
      h(Text, { style: baseStyles.label }, "NIF:"),
      h(Text, { style: baseStyles.value }, client.nif)
    ),
    client.workAddress && h(View, { style: baseStyles.row },
      h(Text, { style: baseStyles.label }, "Dirección:"),
      h(Text, { style: baseStyles.value }, client.workAddress)
    ),
    client.email && h(View, { style: baseStyles.row },
      h(Text, { style: baseStyles.label }, "Email:"),
      h(Text, { style: baseStyles.value }, client.email)
    ),
    client.phone && h(View, { style: baseStyles.row },
      h(Text, { style: baseStyles.label }, "Teléfono:"),
      h(Text, { style: baseStyles.value }, client.phone)
    )
  );
}

interface TableColumn {
  label?: string;
  header?: string;
  width: string | number;
  align?: string;
}

interface TableHeaderProps {
  columns: TableColumn[];
}

function TableHeader({ columns }: TableHeaderProps) {
  return h(View, { style: baseStyles.tableHeader },
    columns.map((col, i) =>
      h(View, { key: i, style: [baseStyles.cell, { width: col.width, textAlign: col.align as any || "left" }] },
        h(Text, {}, col.header || col.label || "")
      )
    )
  );
}

interface TableRowProps {
  cells: { text: string; color?: string; fontWeight?: string }[];
  columns: TableColumn[];
  index?: number;
  highlight?: boolean;
}

function TableRow({ cells, columns, index, highlight = false }: TableRowProps) {
  return h(View, { style: highlight ? baseStyles.tableRowAlt : baseStyles.tableRow },
    cells.map((cell, i) =>
      h(View, { key: i, style: [baseStyles[columns[i]?.align === "right" ? "cellRight" : columns[i]?.align === "center" ? "cellCenter" : "cell"], { width: columns[i]?.width }] },
        h(Text, { style: { color: cell.color, fontWeight: cell.fontWeight } as any }, cell.text)
      )
    )
  );
}

interface TotalsItem {
  label: string;
  value: string | number;
}

interface TotalsSectionProps {
  totals: TotalsItem[];
  highlightTotal?: boolean;
}

function TotalsSection({ totals, highlightTotal = false }: TotalsSectionProps) {
  return h(View, { style: baseStyles.totals },
    totals.map((t, i) => {
      const isLast = i === totals.length - 1;
      return h(View, { key: i, style: [baseStyles.totalRow, isLast ? { marginTop: 10 } : {}] },
        h(Text, { style: [baseStyles.totalLabel, isLast ? { fontSize: 11 } : {}] }, t.label),
        h(Text, { style: [baseStyles.totalValue, isLast ? baseStyles.totalHighlight : {}] }, t.value)
      );
    })
  );
}

interface FooterProps {
  conditions?: string;
  showWatermark?: boolean;
}

function Footer({ conditions, showWatermark = false }: FooterProps) {
  return h(View, {},
    conditions && h(View, { style: baseStyles.conditions },
      h(Text, { style: baseStyles.conditionsTitle }, "Condiciones:"),
      h(Text, {}, conditions)
    ),
    h(View, { style: baseStyles.footer },
      h(Text, {}, "Generado por Carpideck - Software para carpinterías"),
      h(Text, {}, `www.carpideck.com | ${new Date().getFullYear()}`)
    ),
    showWatermark && h(Text, { style: baseStyles.watermark }, "BORRADOR")
  );
}

// ============================================
// PDF PRESUPUESTO
// ============================================

export interface QuotePDFProps {
  quote: {
    id: string;
    number: string;
    date: string;
    validUntil?: string;
    vatRate: number;
    total: number;
    status: "BORRADOR" | "ENVIADO" | "ACEPTADO" | "RECHAZADO";
    conditions?: string;
    client: { name: string; nif?: string; email?: string; phone?: string; workAddress?: string };
    lines: {
      id: string;
      description: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      total: number;
      materialId?: string;
    }[];
  };
  company: {
    name: string;
    nif?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
  client: {
    name: string;
    nif?: string;
    email?: string;
    city?: string;
    postalCode?: string;
    province?: string;
  };
  lines: {
    id: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    total: number;
  }[];
  watermark?: boolean;
}

export function QuotePDF({ quote, company, client, lines, watermark = false }: QuotePDFProps) {
  const columns = [
    { header: "Descripción", width: 200, align: "left" },
    { header: "Cant.", width: 45, align: "center" },
    { header: "Und.", width: 35, align: "center" },
    { header: "P. Unit.", width: 70, align: "right" },
    { header: "Total", width: 70, align: "right" },
  ];

  const subtotal = lines.reduce((sum, l) => sum + (l.total || 0), 0);
  const vat = subtotal * (quote.vatRate || 21) / 100;
  const total = subtotal + vat;

  return h(Document, {},
    h(Page, { size: "A4", style: baseStyles.page },
      h(Header, { company, documentType: "PRESUPUESTO", number: quote.number, date: new Date(quote.date).toLocaleDateString("es-ES") }),
      h(Text, { style: baseStyles.title }, "PRESUPUESTO"),
      h(Text, { style: baseStyles.subtitle }, `Válido hasta ${quote.validUntil ? new Date(quote.validUntil).toLocaleDateString("es-ES") : "30 días"}`),

      h(ClientSection, { client }),

      h(View, { style: baseStyles.section },
        h(TableHeader, { columns }),
        lines.map((line, i) =>
          h(TableRow, {
            key: line.id,
            index: i,
            highlight: i % 2 === 1,
            columns,
            cells: [
              { text: line.description },
              { text: line.quantity.toString() },
              { text: line.unit },
              { text: `€${(line.unitPrice || 0).toFixed(2)}` },
              { text: `€${(line.total || 0).toFixed(2)}`, fontWeight: "600" },
            ]
          })
        )
      ),

      h(TotalsSection, {
        totals: [
          { label: "Base imponible:", value: `€${subtotal.toFixed(2)}` },
          { label: `IVA (${quote.vatRate || 21}%):`, value: `€${vat.toFixed(2)}` },
          { label: "TOTAL:", value: `€${total.toFixed(2)}` },
        ],
        highlightTotal: true
      }),

      h(Footer, { conditions: quote.conditions, showWatermark: watermark })
    )
  );
}

// ============================================
// PDF ALBARÁN
// ============================================

export interface DeliveryNotePDFProps {
  deliveryNote: { number: string; date: string; status?: string; total?: number };
  company: {
    name: string;
    nif?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
  client: {
    name: string;
    nif?: string;
    email?: string;
    city?: string;
    postalCode?: string;
    province?: string;
    workAddress?: string;
    address?: string;
  };
  project: { name: string };
  lines: {
    id: string;
    description?: string;
    concept?: string;
    quantity: number;
    unit: string;
  }[];
}

export function DeliveryNotePDF({ deliveryNote, company, client, project, lines }: DeliveryNotePDFProps) {
  const columns = [
    { header: "Concepto", width: 220, align: "left" },
    { header: "Cantidad", width: 60, align: "center" },
    { header: "Unidad", width: 40, align: "center" },
  ];

  return h(Document, {},
    h(Page, { size: "A4", style: baseStyles.page },
      h(Header, { company, documentType: "ALBARÁN", number: deliveryNote.number, date: new Date(deliveryNote.date).toLocaleDateString("es-ES") }),
      h(Text, { style: baseStyles.title }, "ALBARÁN DE ENTREGA"),
      h(Text, { style: baseStyles.subtitle }, `Proyecto: ${project.name}`),

      h(View, { style: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 } },
        h(ClientSection, { client, title: "CLIENTE" }),
        h(View, { style: baseStyles.section },
          h(Text, { style: baseStyles.sectionTitle }, "OBRA"),
          h(View, { style: baseStyles.row },
            h(Text, { style: baseStyles.label }, "Dirección:"),
            h(Text, { style: baseStyles.value }, client.workAddress || client.address || "—")
          )
        )
      ),

      h(View, { style: baseStyles.section },
        h(TableHeader, { columns }),
        lines.map((line, i) =>
          h(TableRow, {
            key: line.id,
            index: i,
            highlight: i % 2 === 1,
            columns,
            cells: [
              { text: line.description || line.concept || "" },
              { text: line.quantity.toString() },
              { text: line.unit },
            ]
          })
        )
      ),

      h(Footer, { conditions: "La recepción de este albarán implica la conformidad del material entregado." })
    )
  );
}

// ============================================
// PDF FACTURA
// ============================================

export interface InvoicePDFProps {
  invoice: {
    series: string;
    number: string;
    date: string;
    status: "PENDIENTE" | "PARCIAL" | "COMPLETADA" | "CANCELADA";
    verifactuQr?: string;
  };
  company: {
    name: string;
    nif?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
  client: {
    name: string;
    nif?: string;
    email?: string;
    city?: string;
    postalCode?: string;
    province?: string;
    workAddress?: string;
    address?: string;
  };
  lines: {
    id: string;
    description: string;
    quantity: number;
    unit: string;
    price: number;
    vat: number;
  }[];
}

export function InvoicePDF({ invoice, company, client, lines }: InvoicePDFProps) {
  const columns = [
    { header: "Concepto", width: 180, align: "left" },
    { header: "Cant.", width: 45, align: "center" },
    { header: "Und.", width: 35, align: "center" },
    { header: "P. Unit.", width: 70, align: "right" },
    { header: "IVA %", width: 45, align: "center" },
    { header: "Total", width: 70, align: "right" },
  ];

  const subtotal = lines.reduce((sum, l) => sum + (l.price * l.quantity), 0);
  const vatAmount = lines.reduce((sum, l) => sum + (l.price * l.quantity * (l.vat || 21) / 100), 0);
  const total = subtotal + vatAmount;

  return h(Document, {},
    h(Page, { size: "A4", style: baseStyles.page },
      h(Header, { company, documentType: "FACTURA", number: invoice.number.startsWith(`${invoice.series}-`) ? invoice.number : `${invoice.series}-${invoice.number}`, date: new Date(invoice.date).toLocaleDateString("es-ES") }),
      h(Text, { style: baseStyles.title }, "FACTURA"),
      invoice.verifactuQr && h(View, { style: { textAlign: "right", marginBottom: 15 } },
        h(Text, { style: { fontSize: 7, color: colors.muted } }, `Verifactu: ${invoice.verifactuQr}`)
      ),

      h(View, { style: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 } },
        h(ClientSection, { client, title: "CLIENTE" }),
        h(View, { style: baseStyles.section },
          h(Text, { style: baseStyles.sectionTitle }, "DATOS FACTURA"),
          h(View, { style: baseStyles.row },
            h(Text, { style: baseStyles.label }, "Serie:"),
            h(Text, { style: baseStyles.value }, invoice.series)
          ),
          h(View, { style: baseStyles.row },
            h(Text, { style: baseStyles.label }, "Número:"),
            h(Text, { style: baseStyles.value }, invoice.number)
          ),
          h(View, { style: baseStyles.row },
            h(Text, { style: baseStyles.label }, "Estado:"),
            h(Text, { style: baseStyles.value }, invoice.status)
          )
        )
      ),

      h(View, { style: baseStyles.section },
        h(TableHeader, { columns }),
        lines.map((line, i) =>
          h(TableRow, {
            key: line.id,
            index: i,
            highlight: i % 2 === 1,
            columns,
            cells: [
              { text: line.description },
              { text: line.quantity.toString() },
              { text: line.unit || "UD" },
              { text: `€${line.price.toFixed(2)}` },
              { text: `${line.vat || 21}%` },
              { text: `€${(line.price * line.quantity).toFixed(2)}`, fontWeight: "600" },
            ]
          })
        )
      ),

      h(TotalsSection, {
        totals: [
          { label: "Base imponible:", value: `€${subtotal.toFixed(2)}` },
          { label: "IVA:", value: `€${vatAmount.toFixed(2)}` },
          { label: "TOTAL:", value: `€${total.toFixed(2)}` },
        ],
        highlightTotal: true
      }),

      h(Footer, { conditions: invoice.verifactuQr ? "Factura emitida conforme a Verifactu." : undefined })
    )
  );
}

// ============================================
// PDF PLAN DE CORTE
// ============================================

export interface CutPlanPDFProps {
  cutPlan: {
    id: string;
    name: string;
    createdAt: string;
    efficiency: number;
    sheetsCount: number;
    sheets?: Array<{
      id: string;
      index: number;
      material?: { name: string };
      materialId: string;
      width: number;
      height: number;
      cost: number;
      usedArea: number;
      pieces?: Array<{ name: string; width: number; height: number; x: number; y: number; rotated: boolean; grainDirection?: string }>;
      offcuts?: Array<{ id: string; width: number; height: number; area: number; location?: string }>;
    }>;
  };
  company: {
    name: string;
    nif?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
  project: { name: string };
}

export function CutPlanPDF({ cutPlan, company, project }: CutPlanPDFProps) {
  const columns = [
    { header: "Tablero", width: 60, align: "center" },
    { header: "Material", width: 120, align: "left" },
    { header: "Dimensiones", width: 80, align: "center" },
    { header: "Piezas", width: 50, align: "center" },
    { header: "Eficiencia", width: 60, align: "center" },
    { header: "Coste", width: 60, align: "right" },
  ];

  return h(Document, {},
    h(Page, { size: "A4", style: baseStyles.page },
      h(Header, { company, documentType: "PLAN DE CORTE", number: cutPlan.name, date: new Date(cutPlan.createdAt).toLocaleDateString("es-ES") }),
      h(Text, { style: baseStyles.title }, "PLAN DE CORTE / DESPIECE"),
      h(Text, { style: baseStyles.subtitle }, `Proyecto: ${project.name} · Eficiencia global: ${cutPlan.efficiency}% · ${cutPlan.sheetsCount} tableros`),

      h(View, { style: baseStyles.section },
        h(TableHeader, { columns }),
        cutPlan.sheets?.map((sheet, i) =>
          h(TableRow, {
            key: sheet.id,
            index: i,
            highlight: i % 2 === 1,
            columns,
            cells: [
              { text: `${sheet.index + 1}` },
              { text: sheet.material?.name || sheet.materialId },
              { text: `${sheet.width}×${sheet.height} mm` },
              { text: sheet.pieces?.length.toString() || "0" },
              { text: `${((sheet.usedArea / (sheet.width * sheet.height)) * 100).toFixed(1)}%` },
              { text: `€${sheet.cost.toFixed(2)}` },
            ]
          })
        )
      ),

      cutPlan.sheets?.map((sheet, sheetIdx) => {
        const sheetStyle: any = { marginTop: 20 };
        if (sheetIdx > 0) sheetStyle.breakAlways = true;
        return h(View, { key: sheet.id, style: sheetStyle },
          h(Text, { style: { ...baseStyles.sectionTitle, fontSize: 10 } }, `TABLERO ${sheetIdx + 1} - Detalle de piezas`),
          h(View, { style: baseStyles.section },
            h(TableHeader, { columns: [
              { header: "Pieza", width: 100, align: "left" },
              { header: "Medidas", width: 80, align: "center" },
              { header: "Posición (X,Y)", width: 80, align: "center" },
              { header: "Rotada", width: 50, align: "center" },
              { header: "Veta", width: 50, align: "center" },
            ] }),
            sheet.pieces?.map((piece, pi) =>
              h(TableRow, {
                key: `${piece.name}-${pi}`,
                index: pi,
                highlight: pi % 2 === 1,
                columns: [{ width: 100 }, { width: 80 }, { width: 80 }, { width: 50 }, { width: 50 }],
                cells: [
                  { text: piece.name },
                  { text: `${piece.width}×${piece.height} mm` },
                  { text: `(${piece.x}, ${piece.y})` },
                  { text: piece.rotated ? "Sí" : "No" },
                  { text: piece.grainDirection ? "Sí" : "No" },
                ]
              })
            )
          ),

          sheet.offcuts && sheet.offcuts.length > 0 && h(View, { style: { marginTop: 10 } },
            h(Text, { style: { ...baseStyles.sectionTitle, fontSize: 10 } }, "Retales generados"),
            h(View, { style: baseStyles.section },
              h(TableHeader, { columns: [
                { header: "Medidas", width: 120, align: "center" },
                { header: "Área", width: 80, align: "center" },
                { header: "Ubicación", width: 120, align: "left" },
              ] }),
              sheet.offcuts.map((offcut, oi) =>
                h(TableRow, {
                  key: offcut.id,
                  index: oi,
                  highlight: oi % 2 === 1,
                  columns: [{ width: 120 }, { width: 80 }, { width: 120 }],
                  cells: [
                    { text: `${offcut.width}×${offcut.height} mm` },
                    { text: `${(offcut.area / 10000).toFixed(2)} dm²` },
                    { text: offcut.location || "Sin asignar" },
                  ]
                })
              )
            )
          )
        )
      }),

      h(Footer, { conditions: "Este plan de corte es orientativo. Verificar medidas antes de cortar." })
    )
  );
}

// ============================================
// FUNCIONES DE GENERACIÓN
// ============================================

export async function generateQuotePDF(props: any): Promise<Uint8Array> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  return renderToBuffer(h(QuotePDF, props) as any);
}

export async function generateDeliveryNotePDF(props: any): Promise<Uint8Array> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  return renderToBuffer(h(DeliveryNotePDF, props) as any);
}

export async function generateInvoicePDF(props: any): Promise<Uint8Array> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  return renderToBuffer(h(InvoicePDF, props) as any);
}

export async function generateCutPlanPDF(props: any): Promise<Uint8Array> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  return renderToBuffer(h(CutPlanPDF, props) as any);
}