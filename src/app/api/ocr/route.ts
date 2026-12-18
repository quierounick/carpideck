import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { processDeliveryNoteOCR } from "@/services/ocr";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { organizationId, role } = session.user;
    if (!can(session.user, "purchasing:ocr")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const formData = await request.formData();

    const file = formData.get("file") as File;
    const deliveryNoteId = formData.get("deliveryNoteId") as string;

    if (!file) {
      return NextResponse.json({ error: "No se proporcionó archivo" }, { status: 400 });
    }

    // Validar tipo
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: "Tipo de archivo no permitido" }, { status: 400 });
    }

    // Validar tamaño (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Archivo demasiado grande (máx 10MB)" }, { status: 400 });
    }

    // Procesar OCR directamente (versión local sin cola)
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await processDeliveryNoteOCR(buffer, file.type);

    // Si hay deliveryNoteId, guardar resultado en BD
    if (deliveryNoteId) {
      const where = role === "SUPER_ADMIN" ? { id: deliveryNoteId } : { id: deliveryNoteId, organizationId: organizationId! };
      const dn = await prisma.supplierDeliveryNote.findFirst({
        where,
      });
      if (dn) {
        await prisma.supplierDeliveryNote.update({
          where: { id: deliveryNoteId },
          data: {
            ocrText: result.text,
            ocrConfidence: result.confidence,
            status: result.confidence > 70 ? "VALIDADO" : "PENDIENTE",
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      text: result.text,
      confidence: result.confidence,
      lines: result.lines,
      message: `OCR completado: ${result.lines.length} líneas detectadas (confianza ${result.confidence}%)`,
    });
  } catch (error) {
    console.error("[API/OCR/UPLOAD] Error:", error);
    return NextResponse.json({ error: "Error procesando OCR" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { organizationId, role } = session.user;
    if (!can(session.user, "purchasing:ocr")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const deliveryNoteId = searchParams.get("deliveryNoteId");

    if (deliveryNoteId) {
      const where = role === "SUPER_ADMIN" ? { id: deliveryNoteId } : { id: deliveryNoteId, organizationId: organizationId! };
      const dn = await prisma.supplierDeliveryNote.findFirst({
        where,
        select: { id: true, status: true, ocrText: true, ocrConfidence: true, lines: true },
      });
      if (!dn) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
      return NextResponse.json({ deliveryNote: dn });
    }

    return NextResponse.json({ error: "Parámetro requerido: deliveryNoteId" }, { status: 400 });
  } catch (error) {
    console.error("[API/OCR/STATUS] Error:", error);
    return NextResponse.json({ error: "Error consultando estado" }, { status: 500 });
  }
}