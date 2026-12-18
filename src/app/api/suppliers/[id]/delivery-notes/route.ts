import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";
import { applySupplierDeliveryNoteToStock } from "@/lib/stock";

// Use pdf-parse-fork (CommonJS, no worker issues)
const pdfParse = require("pdf-parse-fork");

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "purchasing:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { supplierId: id } : { supplierId: id, organizationId: organizationId! };

    const deliveryNotes = await prisma.supplierDeliveryNote.findMany({
      where,
      orderBy: { date: "desc" },
      include: {
        lines: { include: { material: true } },
        purchaseOrder: { select: { number: true } },
      },
    });

    if (!canViewFinancials(session.user)) {
      return NextResponse.json(
        deliveryNotes.map(({ total, paymentStatus, paidAt, lines, ...note }: any) => ({
          ...note,
          lines: (lines ?? []).map(({ costPrice, material, ...line }: any) => ({
            ...line,
            material: material
              ? (({ costPrice: _c, salePrice: _s, ...m }: any) => m)(material)
              : material,
          })),
        }))
      );
    }

    return NextResponse.json(deliveryNotes);
  } catch (error) {
    console.error("GET /api/suppliers/[id]/delivery-notes error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}


interface IncomingLine {
  materialId?: string | null;
  supplierDescription: string;
  quantity: number;
  costPrice?: number;
  batch?: string | null;
  unit?: string;
  type?: string;
  sku?: string;
}

function slugSku(description: string, fallback: string) {
  const slug = description
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return slug || fallback;
}

function guessMaterialType(description: string): string {
  const d = description.toLowerCase();
  if (/tablero|melamina|mdf|contrachapado|aglomerado|roble|pino|haya/.test(d)) return "TABLERO";
  if (/bisagra|gu[ií]a|tirador|herraje|cierre/.test(d)) return "HERRAJE";
  if (/barniz|laca|pintura|aceite|acabado/.test(d)) return "ACABADO";
  return "CONSUMIBLE";
}

/**
 * Crea el albarán, tipifica en el catálogo los materiales que no casen
 * con ninguno existente y suma las líneas al stock automáticamente.
 * El albarán nace en fase de pago PENDIENTE.
 */
async function createDeliveryNoteWithStock(args: {
  organizationId: string;
  supplierId: string;
  userId: string;
  number: string;
  date?: string | null;
  purchaseOrderId?: string | null;
  projectId?: string | null;
  fileUrl?: string | null;
  ocrText?: string | null;
  ocrConfidence?: number | null;
  lines: IncomingLine[];
  canSeeCosts: boolean;
}) {
  return prisma.$transaction(async (tx) => {
    const resolved = [];
    for (const [idx, line] of args.lines.entries()) {
      let materialId = line.materialId || null;
      if (materialId) {
        const exists = await tx.material.findFirst({
          where: { id: materialId, organizationId: args.organizationId },
          select: { id: true },
        });
        if (!exists) materialId = null;
      }
      if (!materialId) {
        // Género nuevo: se tipifica en el catálogo/stock al reconocerlo.
        const description = (line.supplierDescription || "Material sin descripción").trim();
        const baseSku = line.sku || slugSku(description, `MAT-${Date.now()}-${idx}`);
        let sku = baseSku;
        let suffix = 2;
        while (await tx.material.findFirst({ where: { organizationId: args.organizationId, sku }, select: { id: true } })) {
          sku = `${baseSku}-${suffix++}`;
        }
        const material = await tx.material.create({
          data: {
            organizationId: args.organizationId,
            sku,
            name: description,
            type: (line.type || guessMaterialType(description)) as any,
            unit: (["M2", "ML", "UD", "HORA"].includes(line.unit || "") ? line.unit : "UD") as any,
            costPrice: args.canSeeCosts ? Number(line.costPrice) || 0 : 0,
            description: "Creado automáticamente desde albarán de proveedor",
          },
        });
        materialId = material.id;
      }
      resolved.push({
        materialId,
        supplierDescription: line.supplierDescription || "",
        quantity: Number(line.quantity) || 0,
        costPrice: args.canSeeCosts ? Number(line.costPrice) || 0 : 0,
        batch: line.batch || null,
      });
    }

    const total = resolved.reduce((sum, l) => sum + l.quantity * l.costPrice, 0);
    const note = await tx.supplierDeliveryNote.create({
      data: {
        organizationId: args.organizationId,
        supplierId: args.supplierId,
        purchaseOrderId: args.purchaseOrderId || null,
        projectId: args.projectId || null,
        number: args.number,
        date: args.date ? new Date(args.date) : new Date(),
        total,
        fileUrl: args.fileUrl || null,
        ocrText: args.ocrText || null,
        ocrConfidence: args.ocrConfidence ?? null,
        status: resolved.length > 0 ? "VALIDADO" : "PENDIENTE",
        paymentStatus: "PENDIENTE",
        lines: { create: resolved },
      },
      include: { lines: { include: { material: { select: { id: true, name: true, sku: true } } } } },
    });

    // Entrada automática a stock con movimiento por línea.
    const stock = await applySupplierDeliveryNoteToStock(tx, note.id, args.userId);
    const fresh = await tx.supplierDeliveryNote.findUnique({
      where: { id: note.id },
      include: { lines: { include: { material: { select: { id: true, name: true, sku: true } } } } },
    });
    return { deliveryNote: fresh ?? note, stock };
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role, id: userId } = session.user;
    if (!can(session.user, "purchasing:receive")) return forbidden();
    const { id } = await params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const supplierWhere = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const supplier = await prisma.supplier.findFirst({ where: supplierWhere });
    if (!supplier) {
      return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
    }
    const targetOrgId = supplier.organizationId;
    const canSeeCosts = canViewFinancials(session.user);

    // Alta manual con líneas (JSON): registrar la llegada de género.
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const lines: IncomingLine[] = Array.isArray(body.lines) ? body.lines : [];
      if (!body.number || lines.length === 0) {
        return NextResponse.json({ error: "Número y al menos una línea son obligatorios" }, { status: 400 });
      }
      if (lines.some((l) => !l.supplierDescription?.trim() && !l.materialId)) {
        return NextResponse.json({ error: "Cada línea necesita material o descripción" }, { status: 400 });
      }
      if (lines.some((l) => !(Number(l.quantity) > 0))) {
        return NextResponse.json({ error: "Cada línea necesita una cantidad mayor que cero" }, { status: 400 });
      }
      const existing = await prisma.supplierDeliveryNote.findFirst({
        where: { organizationId: targetOrgId, number: body.number },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json({ error: "Ya existe un albarán con ese número" }, { status: 400 });
      }
      const { deliveryNote, stock } = await createDeliveryNoteWithStock({
        organizationId: targetOrgId,
        supplierId: id,
        userId,
        number: body.number,
        date: body.date,
        purchaseOrderId: body.purchaseOrderId || null,
        projectId: body.projectId || null,
        lines,
        canSeeCosts,
      });
      return NextResponse.json({ ...deliveryNote, stockApplied: stock.applied, stockBalances: stock.balances }, { status: 201 });
    }

    // Alta desde PDF del proveedor (OCR/texto): se reconocen las líneas,
    // se tipifican los materiales nuevos y entran a stock igual que arriba.
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const purchaseOrderId = formData.get("purchaseOrderId") as string | null;
    const projectId = formData.get("projectId") as string | null;
    const number = formData.get("number") as string;
    const date = formData.get("date") as string;

    if (!file || !number) {
      return NextResponse.json({ error: "Archivo y número son obligatorios" }, { status: 400 });
    }

    const key = `supplier-delivery-note/${id}/${Date.now()}-${file.name}`;
    let fileUrl: string;
    try {
      fileUrl = await uploadFile(file, key, file.type);
    } catch (e) {
      console.error("[delivery-notes] S3 upload failed, using local path:", e);
      fileUrl = `/uploads/${key.split("/").pop()}`;
    }

    let ocrText = "";
    let ocrConfidence = 0;
    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const data = await pdfParse(buffer);
        ocrText = data.text;
        ocrConfidence = 100;
      } catch (e: any) {
        return NextResponse.json({ error: "Error extrayendo PDF: " + e.message }, { status: 500 });
      }
    } else {
      return NextResponse.json({ error: "Las imágenes requieren OCR. Usa PDF con texto extraíble." }, { status: 400 });
    }

    const materials = await prisma.material.findMany({
      where: { organizationId: targetOrgId },
      select: { id: true, sku: true, name: true, description: true },
    });
    const parsedLines = parseDeliveryNoteLines(ocrText);
    const resolvedLines = resolveLinesToMaterials(parsedLines, materials);

    const { deliveryNote, stock } = await createDeliveryNoteWithStock({
      organizationId: targetOrgId,
      supplierId: id,
      userId,
      number,
      date,
      purchaseOrderId,
      projectId,
      fileUrl,
      ocrText,
      ocrConfidence,
      lines: resolvedLines,
      canSeeCosts,
    });

    return NextResponse.json({ ...deliveryNote, stockApplied: stock.applied, stockBalances: stock.balances }, { status: 201 });
  } catch (error) {
    console.error("POST /api/suppliers/[id]/delivery-notes error:", error);
    const message = error instanceof Error ? error.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function parseDeliveryNoteLines(text: string) {
  const lines: any[] = [];
  const textLines = text.split("\n").filter(l => l.trim().length > 5);

  textLines.forEach((line, idx) => {
    const trimmed = line.trim();

    // Patrón albarán: "REF-ID  DESCRIPCION  CANT  UNIDAD  LOTE"
    // Ej: "LST-4020 Liston pino cepillado 40 x 20 mm 48 ud L26091"
    const refMatch = trimmed.match(/^([A-Z]{2,5}-\d{2,4})\s+(.+?)\s+(\d+[.,]?\d*)\s+(\w+)\s+([A-Z]+)\d+$/);
    if (refMatch) {
      lines.push({
        materialId: "pending-" + idx,
        supplierDescription: refMatch[2].trim(),
        quantity: parseFloat(refMatch[3].replace(",", ".")),
        costPrice: 0,
        batch: refMatch[5] ? refMatch[5] + refMatch[4] : null,
      });
      return;
    }

    // Patrón alternativo: "REF: DESCRIPCION - CANT UD - PRECIO"
    const altMatch = trimmed.match(/REF:?\s*(.{3,50}?)\s*-\s*(\d+[.,]?\d*)\s*UD?\s*-\s*€?\s*(\d+[.,]?\d{2})/i);
    if (altMatch) {
      lines.push({
        materialId: "pending-" + idx,
        supplierDescription: altMatch[1].trim(),
        quantity: parseFloat(altMatch[2].replace(",", ".")),
        costPrice: parseFloat(altMatch[3].replace(",", ".")),
        batch: null,
        unit: "ud",
      });
    }
  });

  return lines;
}

function resolveLinesToMaterials(
  lines: any[],
  materials: Array<{ id: string; sku: string; name: string; description: string | null }>
): any[] {
  // Intentar matchear cada línea con un material existente por SKU o nombre
  return lines.map((line) => {
    // Buscar material por SKU (si la ref del albarán coincide con un SKU)
    let matched = materials.find(
      (m) =>
        m.sku.toLowerCase() === (line.supplierDescription || "").toLowerCase().split(" ")[0]
    );

    // Si no match por SKU, intentar por nombre parcial
    if (!matched && line.supplierDescription) {
      const desc = line.supplierDescription.toLowerCase();
      matched = materials.find((m) =>
        m.name.toLowerCase().includes(desc.substring(0, 15)) ||
        (m.description && m.description.toLowerCase().includes(desc.substring(0, 15)))
      );
    }

    return {
      materialId: matched ? matched.id : null,
      supplierDescription: line.supplierDescription,
      quantity: line.quantity,
      costPrice: line.costPrice || 0,
      batch: line.batch || null,
      expiryDate: null,
    };
  });
}
