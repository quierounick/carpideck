import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { uploadFile, deleteFile, getFileUrl } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId } = session.user;
    
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const type = formData.get("type") as string; // "supplier-delivery-note", "cut-plan", etc.
    const id = formData.get("id") as string; // ID de la entidad relacionada

    if (!file) {
      return NextResponse.json({ error: "No se proporcionó archivo" }, { status: 400 });
    }

    // Validar tipo
    const validTypes = ["supplier-delivery-note", "cut-plan", "project", "material-image"];
    if (!validTypes.includes(type || "")) {
      return NextResponse.json({ error: "Tipo de archivo inválido" }, { status: 400 });
    }

    // Generar key único
    const timestamp = Date.now();
    const key = `${type}/${id}/${timestamp}-${file.name.replace(/\s/g, "_")}`;
    const fileUrl = await uploadFile(file, key, file.type);

    return NextResponse.json({
      url: fileUrl,
      key,
      name: file.name,
      size: file.size,
      type: file.type,
    });
  } catch (error) {
    console.error("Error uploading file:", error);
    return NextResponse.json({ error: "Error al subir archivo" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");

    if (!key) {
      return NextResponse.json({ error: "Key no proporcionada" }, { status: 400 });
    }

    const deleted = await deleteFile(key);
    if (deleted) {
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "No se pudo eliminar el archivo" }, { status: 500 });
  } catch (error) {
    console.error("Error deleting file:", error);
    return NextResponse.json({ error: "Error al eliminar archivo" }, { status: 500 });
  }
}