import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { ProjectStatus, WorkflowStepStatus } from "@prisma/client";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";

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
    if (!can(session.user, "projects:view")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id, deletedAt: null } : { id, organizationId: organizationId!, deletedAt: null };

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

    if (!canViewFinancials(session.user)) {
      // Vista de taller: sin presupuesto, costes, margen ni totales de factura.
      const { budgetBase, realCost, margin, quote, invoices, projectCost, ...rest } = project as any;
      return NextResponse.json({
        ...rest,
        quote: quote ? { id: quote.id, number: quote.number, status: quote.status } : null,
        invoices: (invoices ?? []).map(({ total, ...inv }: any) => inv),
        projectCost: null,
      });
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
    if (!can(session.user, "projects:edit")) return forbidden();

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
    if (!can(session.user, "projects:delete")) return forbidden();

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

    if (existing.deletedAt) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }
    if (existing.status === "FACTURADO") {
      return NextResponse.json(
        { error: "Un proyecto facturado no se puede eliminar; anula antes su factura si procede" },
        { status: 400 }
      );
    }

    // Borrado suave: desaparece de las listas pero se conserva el
    // histórico enlazado (facturas, albaranes, horas, planes de corte).
    // El borrado duro arrastraría en cascada facturas y albaranes.
    await prisma.project.update({ where: { id }, data: { deletedAt: new Date() } });
    return NextResponse.json({ ok: true, deleted: "soft" });
  } catch (error) {
    console.error("DELETE /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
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
    const { organizationId, role } = session.user;
    if (!can(session.user, "projects:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { id } = await params;
    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const existing = await prisma.project.findFirst({ where });

    if (!existing) {
      return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
    }

    if (!existing.deletedAt) {
      return NextResponse.json({ error: "El proyecto no está eliminado" }, { status: 400 });
    }

    // Restaurar: quitar deletedAt
    const project = await prisma.project.update({
      where: { id },
      data: { deletedAt: null },
      include: {
        client: true,
        workflowSteps: { orderBy: { order: "asc" } },
      },
    });

    return NextResponse.json({ ...project, restored: true });
  } catch (error) {
    console.error("POST /api/projects/[id]/restore error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}