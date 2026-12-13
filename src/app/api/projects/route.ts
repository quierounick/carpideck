import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { ProjectStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as ProjectStatus | null;
    const clientId = searchParams.get("clientId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (status) where.status = status;
    if (clientId) where.clientId = clientId;

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          quote: { select: { id: true, number: true } },
          workflowSteps: { orderBy: { order: "asc" } },
          cutPlans: { orderBy: { createdAt: "desc" }, take: 5 },
          _count: { select: { workEntries: true, cutPlans: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    return NextResponse.json({
      projects,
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