import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { ProjectStatus, WorkflowStepStatus } from "@prisma/client";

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
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const project = await prisma.project.findFirst({
      where,
      include: {
        client: true,
        quote: true,
        workflowSteps: {
          orderBy: { order: "asc" },
          include: {
            assignedUser: { select: { id: true, name: true } },
            workEntries: { select: { id: true, hours: true, date: true, type: true, description: true } },
          },
        },
        workEntries: { orderBy: { date: "desc" } },
        cutPlans: { select: { id: true, name: true, efficiency: true } },
        deliveryNotes: { select: { id: true, number: true, date: true, status: true } },
        invoices: { select: { id: true, number: true, date: true, status: true, total: true } },
        projectCost: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error) {
    console.error("GET /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(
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
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const body = await request.json();
    const { status, name, startDate, dueDate, budgetBase, realCost, workflowSteps } = body;

    const existing = await prisma.project.findFirst({
      where,
    });

    if (!existing) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    // Validar transiciones de estado
    if (status && status !== existing.status) {
      const validTransitions: Record<ProjectStatus, ProjectStatus[]> = {
        ACTIVO: ["COMPLETADO", "CANCELADO"],
        COMPLETADO: ["ACTIVO", "FACTURADO"],
        FACTURADO: [],
        CANCELADO: ["ACTIVO"],
      };
      if (!validTransitions[existing.status]?.includes(status)) {
        return NextResponse.json(
          { error: `Transición inválida de ${existing.status} a ${status}` },
          { status: 400 }
        );
      }
    }

    const project = await prisma.project.update({
      where: { id },
      data: {
        status: status || existing.status,
        name: name || existing.name,
        startDate: startDate ? new Date(startDate) : existing.startDate,
        dueDate: dueDate ? new Date(dueDate) : existing.dueDate,
        budgetBase: budgetBase !== undefined ? budgetBase : existing.budgetBase,
        realCost: realCost !== undefined ? realCost : existing.realCost,
        workflowSteps: workflowSteps
          ? {
              deleteMany: {},
              create: workflowSteps.map((s: any, idx: number) => ({
                order: idx,
                name: s.name,
                status: s.status || "PENDIENTE",
                assignedUserId: s.assignedUserId || null,
                estimatedHours: s.estimatedHours || null,
                plannedDate: s.plannedDate ? new Date(s.plannedDate) : null,
              })),
            }
          : undefined,
      },
      include: {
        client: true,
        workflowSteps: { orderBy: { order: "asc" } },
      },
    });

    return NextResponse.json(project);
  } catch (error) {
    console.error("PATCH /api/projects/[id] error:", error);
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
    const { organizationId, role } = session.user;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const existing = await prisma.project.findFirst({
      where,
    });

    if (!existing) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    if (existing.status !== "ACTIVO") {
      return NextResponse.json(
        { error: "Solo se pueden eliminar proyectos activos" },
        { status: 400 }
      );
    }

    await prisma.project.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}