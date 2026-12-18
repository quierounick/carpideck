import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { WorkEntryType } from "@prisma/client";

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
    const { id: projectId } = await params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { hours, type, date, description, stepId } = body;

    if (!hours || hours <= 0 || !type) {
      return NextResponse.json(
        { error: "Horas (>0) y tipo son obligatorios" },
        { status: 400 }
      );
    }

    if (!["TALLER", "MONTAJE"].includes(type)) {
      return NextResponse.json(
        { error: "Tipo debe ser TALLER o MONTAJE" },
        { status: 400 }
      );
    }

    // Verificar que el proyecto existe
    const where = role === "SUPER_ADMIN" ? { id: projectId } : { id: projectId, organizationId: organizationId! };
    const project = await prisma.project.findFirst({
      where,
    });
    if (!project) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    const entry = await prisma.workEntry.create({
      data: {
        projectId,
        userId,
        organizationId: organizationId!,
        stepId: stepId || null,
        hours,
        type: type as WorkEntryType,
        date: date ? new Date(date) : new Date(),
        description,
      },
      include: {
        step: { select: { id: true, name: true } },
      },
    });

    // Actualizar coste real del proyecto
    const hourCost = 30; // €/hora (configurable)
    await prisma.project.update({
      where: where,
      data: {
        realCost: { increment: hours * hourCost },
      },
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/work-entries error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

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
    const { id: projectId } = await params;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const stepId = searchParams.get("stepId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: any = role === "SUPER_ADMIN" ? { projectId } : { projectId, organizationId: organizationId! };
    if (stepId) where.stepId = stepId;
    if (from) where.date = { ...where.date, gte: new Date(from) };
    if (to) where.date = { ...where.date, lte: new Date(to) };

    const entries = await prisma.workEntry.findMany({
      where,
      include: {
        user: { select: { id: true, name: true } },
        step: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("GET /api/projects/[id]/work-entries error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}