import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { WorkflowStepStatus } from "@prisma/client";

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
    const { name, order, estimatedHours, plannedDate, status = "PENDIENTE", assignedUserId } = body;

    if (!name || order === undefined) {
      return NextResponse.json({ error: "Nombre y orden son obligatorios" }, { status: 400 });
    }

    // Verificar que el proyecto existe
    const where = role === "SUPER_ADMIN" ? { id: projectId } : { id: projectId, organizationId: organizationId! };
    const project = await prisma.project.findFirst({
      where,
    });
    if (!project) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    const step = await prisma.workflowStep.create({
      data: {
        projectId,
        name,
        order,
        status: status as WorkflowStepStatus,
        estimatedHours: estimatedHours || null,
        plannedDate: plannedDate ? new Date(plannedDate) : null,
        assignedUserId: assignedUserId || null,
      },
      include: { assignedUser: { select: { id: true, name: true } } },
    });

    return NextResponse.json(step, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/workflow-steps error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}