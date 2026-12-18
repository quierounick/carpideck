import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { WorkflowStepStatus } from "@prisma/client";
import { can, forbidden } from "@/lib/rbac";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId } = session.user;
    const { id: stepId } = await params;

    if (!can(session.user, "projects:edit")) {
      return forbidden();
    }

    const body = await request.json();
    const { status, name, estimatedHours, plannedDate, assignedUserId } = body;

    // Verificar que la fase pertence al proyecto de la organización
    const step = await prisma.workflowStep.findFirst({
      where: { id: stepId },
      include: { project: true },
    });

    if (!step) {
      return NextResponse.json({ error: "Fase no encontrada" }, { status: 404 });
    }

    if (step.project.organizationId !== organizationId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const updated = await prisma.workflowStep.update({
      where: { id: stepId },
      data: {
        status: status ? (status as WorkflowStepStatus) : undefined,
        name: name || undefined,
        estimatedHours: estimatedHours !== undefined ? estimatedHours : undefined,
        plannedDate: plannedDate ? new Date(plannedDate) : undefined,
        assignedUserId: assignedUserId || undefined,
      },
      include: {
        assignedUser: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/projects/workflow-steps/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId } = session.user;
    const { id: stepId } = await params;

    if (!can(session.user, "projects:edit")) {
      return forbidden();
    }

    // Verificar que la fase pertence al proyecto de la organización
    const step = await prisma.workflowStep.findFirst({
      where: { id: stepId },
      include: { project: true },
    });

    if (!step) {
      return NextResponse.json({ error: "Fase no encontrada" }, { status: 404 });
    }

    if (step.project.organizationId !== organizationId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    // Verificar que no tiene partes de trabajo asociadas
    const workEntryCount = await prisma.workEntry.count({
      where: { stepId },
    });

    if (workEntryCount > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar una fase con partes de trabajo registrados" },
        { status: 400 }
      );
    }

    await prisma.workflowStep.delete({ where: { id: stepId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/workflow-steps/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}