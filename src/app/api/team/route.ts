import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword, generateSecureToken } from "@/lib/password";
import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { effectivePermissions, PermissionOverrides } from "@/lib/permissions";
import { can, forbidden } from "@/lib/rbac";

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["GERENTE", "COMERCIAL", "CARPINTERO"]),
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    if (!can(session.user, "users:view")) {
      return forbidden();
    }

    const { organizationId, role } = session.user;

    // SUPER_ADMIN sees all memberships across all organizations
    const where = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };

    const memberships = await prisma.membership.findMany({
      where,
      include: {
        user: {
          select: { id: true, email: true, name: true, role: true, active: true, createdAt: true, twoFactorEnabled: true },
        },
        organization: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      members: memberships.map((m) => ({
        id: m.id,
        userId: m.user.id,
        email: m.user.email,
        name: m.user.name,
        role: m.role,
        // Credenciales del login: overrides guardados y permisos efectivos.
        permissionOverrides: (m.permissions as PermissionOverrides | null) || { granted: [], revoked: [] },
        permissions: effectivePermissions(m.role, m.permissions as PermissionOverrides | null),
        active: m.user.active,
        twoFactorEnabled: m.user.twoFactorEnabled,
        joinedAt: m.createdAt,
        isCurrentUser: m.user.id === session.user.id,
        organizationId: m.organizationId,
        organizationName: m.organization?.name,
      })),
    });
  } catch (error) {
    console.error("[API/TEAM/GET] Error:", error);
    return NextResponse.json({ error: "Error obteniendo equipo" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    if (!can(session.user, "users:create")) {
      return forbidden();
    }

    const { organizationId, role } = session.user;
    const body = await request.json();
    const parsed = inviteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    const { email, role: inviteRole } = parsed.data;

    // SUPER_ADMIN must specify organization
    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    // Verificar si ya existe en esta organización
    const existingMembership = await prisma.membership.findFirst({
      where: {
        organizationId: targetOrgId,
        user: { email },
      },
      include: { user: true },
    });

    if (existingMembership) {
      return NextResponse.json({ error: "Este usuario ya pertenece a la organización" }, { status: 400 });
    }

    // Buscar usuario existente o crear invitación pendiente
    let user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Usuario existe - añadir membership directo
      await prisma.membership.create({
        data: { userId: user.id, organizationId: targetOrgId, role: inviteRole },
      });
    } else {
      // Usuario no existe - crear con password temporal y membership
      const tempPassword = generateSecureToken(12);
      const passwordHash = await hashPassword(tempPassword);

      user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: email.split("@")[0], // temporal
          role: inviteRole,
          active: true,
          memberships: { create: { organizationId: targetOrgId, role: inviteRole } },
        },
      });

      // TODO: Enviar email de invitación con tempPassword y link para completar registro
      console.log(`[INVITE] Nueva invitación para ${email}: password temporal = ${tempPassword}`);
    }

    return NextResponse.json({
      success: true,
      message: "Usuario invitado correctamente",
      user: { id: user.id, email: user.email, name: user.name, role: inviteRole },
    });
  } catch (error) {
    console.error("[API/TEAM/POST] Error:", error);
    return NextResponse.json({ error: "Error invitando usuario" }, { status: 500 });
  }
}