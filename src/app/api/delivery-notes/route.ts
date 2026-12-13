import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createDeliveryNoteSchema = z.object({
  projectId: z.string().min(1, "Proyecto obligatorio"),
  clientId: z.string().min(1, "Cliente obligatorio"),
  number: z.string().min(1, "Número obligatorio"),
  date: z.string().optional(),
  lines: z.array(z.object({
    concept: z.string().min(1),
    quantity: z.number().positive(),
    unit: z.string().default("UD"),
    price: z.number().nonnegative(),
  })).min(1, "Al menos una línea"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const orgId = session.user.organizationId!;
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const projectId = searchParams.get("projectId");
    const clientId = searchParams.get("clientId");
    const limit = parseInt(searchParams.get("limit") || "50");
    const page = parseInt(searchParams.get("page") || "1");
    const skip = (page - 1) * limit;

    const where: any = { organizationId: orgId! };
    if (status) where.status = status;
    if (projectId) where.projectId = projectId;
    if (clientId) where.clientId = clientId;

    const [deliveryNotes, total] = await Promise.all([
      prisma.deliveryNote.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, nif: true } },
          project: { select: { id: true, name: true } },
          invoice: { select: { id: true, number: true, series: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
        skip,
      }),
      prisma.deliveryNote.count({ where }),
    ]);

    return NextResponse.json({ deliveryNotes, total, page, limit });
  } catch (error) {
    console.error("[GET /api/delivery-notes]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const orgId = session.user.organizationId!;
    const body = await req.json();
    const data = createDeliveryNoteSchema.parse(body);

    // Verificar cliente
    const client = await prisma.client.findFirst({
      where: { id: data.clientId, organizationId: orgId! },
    });
    if (!client) return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });

    // Verificar proyecto
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, organizationId: orgId! },
    });
    if (!project) return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });

    // Verificar número único
    const existing = await prisma.deliveryNote.findFirst({
      where: { organizationId: orgId!, number: data.number },
    });
    if (existing) return NextResponse.json({ error: "Número de albarán ya existe" }, { status: 400 });

    const deliveryNote = await prisma.deliveryNote.create({
      data: {
        organizationId: orgId!,
        projectId: data.projectId,
        clientId: data.clientId,
        number: data.number,
        date: data.date ? new Date(data.date) : new Date(),
        status: "BORRADOR",
      },
      include: { client: true, project: true },
    });

    return NextResponse.json({ deliveryNote }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error("[POST /api/delivery-notes]", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}