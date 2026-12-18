import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

// POST /api/projects/clone-template - Crea proyecto con fases por defecto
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
    const { clientId, name, budgetBase } = body;

    if (!clientId || !name) {
      return NextResponse.json(
        { error: "Cliente y nombre son obligatorios" },
        { status: 400 }
      );
    }

    const budgetBaseNum = budgetBase ? parseFloat(budgetBase) : 0;

    // SUPER_ADMIN must provide organizationId in body
    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    // Fases por defecto para carpintería
    const defaultSteps = [
      { order: 0, name: "Diseño y planificación", estimatedHours: 8 },
      { order: 1, name: "Corte y preparación", estimatedHours: 16 },
      { order: 2, name: "Mecanizado y taladrado", estimatedHours: 12 },
      { order: 3, name: "Montaje en taller", estimatedHours: 20 },
      { order: 4, name: "Acabado y lacado", estimatedHours: 16 },
      { order: 5, name: "Transporte e instalación", estimatedHours: 12 },
    ];

    const project = await prisma.project.create({
      data: {
        organizationId: targetOrgId,
        clientId,
        name,
        budgetBase: budgetBaseNum,
        createdById: userId,
        workflowSteps: {
          create: defaultSteps.map((s) => ({
            order: s.order,
            name: s.name,
            estimatedHours: s.estimatedHours,
            status: s.order === 0 ? "EN_PROGRESO" : "PENDIENTE",
          })),
        },
      },
      include: {
        client: true,
        workflowSteps: { orderBy: { order: "asc" } },
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/clone-template error:", error);
    const message = error instanceof Error ? error.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}