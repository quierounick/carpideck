import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { ProjectStatus } from "@prisma/client";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as ProjectStatus | null;
    const clientId = searchParams.get("clientId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;
    const includeDeleted = searchParams.get("includeDeleted") === "true";

    const where: any = role === "SUPER_ADMIN" ? { deletedAt: null } : { organizationId: organizationId!, deletedAt: null };
    if (includeDeleted) {
      // Permitir ver proyectos eliminados (papelera) - SUPER_ADMIN o GERENTE
      delete where.deletedAt;
    }
    if (status) where.status = status;

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          quote: { select: { id: true, number: true } },
          workflowSteps: { orderBy: { order: "asc" } },
          cutPlans: { orderBy: { createdAt: "desc" }, take: 5, include: { sheets: { select: { cost: true } } } },
          _count: { select: { workEntries: true, cutPlans: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    // Coste de cada plan de corte solo para quien ve cifras; si no, null
    // y la tarjeta no pinta importe (antes salía "NaN €" al carpintero).
    const withCutCosts = projects.map((project: any) => ({
      ...project,
      cutPlans: (project.cutPlans ?? []).map(({ sheets, ...plan }: any) => ({
        ...plan,
        totalCost: canViewFinancials(session.user)
          ? (sheets ?? []).reduce((sum: number, sh: any) => sum + (sh.cost || 0), 0)
          : null,
      })),
    }));
    // El taller ve el proyecto, no sus cifras.
    const visibleProjects = canViewFinancials(session.user)
      ? withCutCosts
      : withCutCosts.map(({ budgetBase, realCost, margin, ...rest }: any) => rest);

    return NextResponse.json({
      projects: visibleProjects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role, id: userId } = session.user;
    if (!can(session.user, "projects:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { clientId, name, quoteId, startDate, dueDate, budgetBase, steps } = body;

    if (!clientId || !name) {
      return NextResponse.json(
        { error: "Cliente y nombre son obligatorios" },
        { status: 400 }
      );
    }

    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const project = await prisma.project.create({
      data: {
        organizationId: targetOrgId,
        clientId,
        name,
        quoteId: quoteId || null,
        startDate: startDate ? new Date(startDate) : null,
        dueDate: dueDate ? new Date(dueDate) : null,
        budgetBase: budgetBase || 0,
        createdById: userId,
        workflowSteps: steps
          ? {
              create: steps.map((s: any, idx: number) => ({
                order: idx,
                name: s.name,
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

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}