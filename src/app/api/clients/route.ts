import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:view")) return forbidden();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { nif: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
        include: { _count: { select: { quotes: true, projects: true } } },
      }),
      prisma.client.count({ where }),
    ]);

    return NextResponse.json({
      clients,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/clients error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();
    const { name, nif, email, phone, workAddress, notes } = body;

    if (!name) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    // SUPER_ADMIN must provide organizationId in body
    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const client = await prisma.client.create({
      data: {
        organizationId: targetOrgId,
        name,
        nif,
        email,
        phone,
        workAddress,
        notes,
      },
      include: { _count: { select: { quotes: true, projects: true } } },
    });

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    console.error("POST /api/clients error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "clients:edit")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    const body = await request.json();
    const { name, nif, email, phone, workAddress, notes } = body;

    const where = role === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };

    const client = await prisma.client.update({
      where,
      data: { name, nif, email, phone, workAddress, notes },
      include: { _count: { select: { quotes: true, projects: true } } },
    });

    return NextResponse.json(client);
  } catch (error) {
    console.error("PATCH /api/clients error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}