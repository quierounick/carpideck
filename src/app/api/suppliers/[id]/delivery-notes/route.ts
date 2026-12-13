import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";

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

    return NextResponse.json(deliveryNotes);
  } catch (error) {
    console.error("GET /api/suppliers/[id]/delivery-notes error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  console.log("[delivery-notes] POST START");
  try {
    console.log("[delivery-notes] POST request received");
    const session = await auth();
    console.log("[delivery-notes] Session:", session?.user?.email);
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role, id: userId } = session.user;
    const { id } = await params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const purchaseOrderId = formData.get("purchaseOrderId") as string | null;
    const projectId = formData.get("projectId") as string | null;
    const number = formData.get("number") as string;
    const date = formData.get("date") as string;

    if (!file || !number) {
      return NextResponse.json({ error: "Archivo y número son obligatorios" }, { status: 400 });
    }

    // Validar proveedor
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const supplier = await prisma.supplier.findFirst({ where });
    if (!supplier) {
      return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
    }

    // Subir archivo a S3
    const key = `supplier-delivery-note/${id}/${Date.now()}-${file.name}`;
    let fileUrl: string;

    try {
      fileUrl = await uploadFile(file, key, file.type);
      console.log("[delivery-notes] File uploaded to S3:", fileUrl);
    } catch (e) {
      console.error("[delivery-notes] S3 upload failed, using local path:", e);
      // Fallback a local path si S3 falla
      fileUrl = `/uploads/${key.split("/").pop()}`;
    }

    console.log("[delivery-notes] File uploaded:", file.name, "size:", file.size, "type:", file.type);

    // Extraer texto del PDF (sin OCR - más rápido y fiable)
    let ocrText = "";
    let ocrConfidence = 0;

    const isPdf = file.name.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const data = await pdfParse(buffer);
        ocrText = data.text;
        ocrConfidence = 100;
        console.log("[delivery-notes] PDF text extracted, length:", ocrText.length);
      } catch (e: any) {
        console.error("[delivery-notes] PDF text extraction failed:", e.message, e.stack);
        return NextResponse.json({
          error: "Error extrayendo PDF: " + e.message
        }, { status: 500 });
      }
    } else {
      // Imagen: por ahora solo avisar
      return NextResponse.json({
        error: "Las imágenes requieren OCR. Usa PDF con texto extraíble."
      }, { status: 400 });
    }

    console.log("[delivery-notes] OCR text preview:", ocrText.substring(0, 200));

    // Buscar materiales por referencia/descripción en el catálogo
    const materialsWhere = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    const materials = await prisma.material.findMany({
      where: materialsWhere,
      select: { id: true, sku: true, name: true, description: true },
    });
    console.log("[delivery-notes] Materials found:", materials.length);

    const parsedLines = parseDeliveryNoteLines(ocrText);
    console.log("[delivery-notes] Parsed lines:", parsedLines.length);

    const resolvedLines = resolveLinesToMaterials(parsedLines, materials);
    console.log("[delivery-notes] Resolved lines:", resolvedLines.length);

    // Crear albarán de proveedor
    const deliveryNote = await prisma.supplierDeliveryNote.create({
      data: {
        organizationId: organizationId!,
        supplierId: id,
        purchaseOrderId: purchaseOrderId || null,
        projectId: projectId || null,
        number,
        date: date ? new Date(date) : new Date(),
        fileUrl,
        ocrText,
        ocrConfidence,
        status: "PENDIENTE",
        lines: {
          create: resolvedLines,
        },
      },
      include: { lines: { include: { material: { select: { id: true, name: true, sku: true } } } } },
    });

    return NextResponse.json(deliveryNote, { status: 201 });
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
      materialId: matched ? matched.id : "unresolved",
      supplierDescription: line.supplierDescription,
      quantity: line.quantity,
      costPrice: line.costPrice || 0,
      batch: line.batch || null,
      expiryDate: null,
    };
  }).filter((l) => l.materialId !== "unresolved");
}
