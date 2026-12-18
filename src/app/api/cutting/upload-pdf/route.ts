import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

// PDF to buffer helper
async function pdfToBuffer(pdfBase64: string): Promise<Buffer> {
  return Buffer.from(pdfBase64, "base64");
}

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "cutting:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { cutPlanId, pdfBase64, fileName } = body;

    if (!pdfBase64 || !cutPlanId) {
      return NextResponse.json({ error: "Faltan parámetros" }, { status: 400 });
    }

    // Verificar que el cutPlan existe y pertenece a la organización
    const where = role === "SUPER_ADMIN" ? { id: cutPlanId } : { id: cutPlanId, organizationId: organizationId! };
    const cutPlan = await prisma.cutPlan.findFirst({
      where,
    });
    if (!cutPlan) {
      return NextResponse.json({ error: "Plan de corte no encontrado" }, { status: 404 });
    }

    // Convertir base64 a buffer y subir a S3
    const buffer = Buffer.from(pdfBase64, "base64");
    const key = `cut-plan-pdf/${cutPlanId}/${fileName || `plan-${Date.now()}.pdf`}`;

    let fileUrl: string;
    try {
      fileUrl = await uploadFile(
        new File([buffer], fileName, { type: "application/pdf" }),
        key,
        "application/pdf"
      );
    } catch (e) {
      console.error("Error uploading to S3:", e);
      // Fallback a local path
      fileUrl = `/uploads/${key.split("/").pop()}`;
    }

    // Actualizar cutPlan con URL del PDF
    await prisma.cutPlan.update({
      where: { id: cutPlanId },
      data: { pdfUrl: fileUrl },
    });

    return NextResponse.json({ fileUrl });
  } catch (error) {
    console.error("Error uploading PDF to S3:", error);
    return NextResponse.json({ error: "Error subiendo PDF" }, { status: 500 });
  }
}