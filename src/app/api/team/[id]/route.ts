import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ALL_PERMISSIONS, effectivePermissions, overridesForSelection, PermissionOverrides } from "@/lib/permissions";

const updateSchema = z.object({
  role: z.enum(["GERENTE", "COMERCIAL", "CARPINTERO"]).optional(),
  active: z.boolean().optional(),
  // Lista completa de permisos que debe tener el login (credenciales).
  // Se guarda como granted/revoked sobre la matriz de su rol.
  permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    // SUPER_ADMIN and GERENTE can manage team
    if (session.user.role !== "GERENTE" && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Solo el gerente o super admin puede modificar equipo" }, { status: 403 });
    }

    const { id } = await params;
    const { organizationId, role: userRole } = session.user;
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    // Verificar que la membership pertenece a la organización
    const where = userRole === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const membership = await prisma.membership.findFirst({
      where,
      include: { user: true },
    });

    if (!membership) {
      return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });
    }

    // No permitir modificarse a sí mismo
    if (membership.userId === session.user.id) {
      return NextResponse.json({ error: "No puedes modificarte a ti mismo" }, { status: 400 });
    }

    const { role, active, permissions } = parsed.data;
    const finalRole = role ?? membership.role;

    // Credenciales: si viene la lista seleccionada, se convierte a
    // granted/revoked sobre la matriz del rol final. Si solo cambia el
    // rol, se conservan los overrides que ya tuviera el login.
    const overrides: PermissionOverrides | undefined =
      permissions !== undefined
        ? overridesForSelection(finalRole, permissions)
        : undefined;

    await prisma.$transaction([
      prisma.membership.update({
        where: { id },
        data: {
          ...(role !== undefined ? { role } : {}),
          ...(overrides !== undefined ? { permissions: overrides as any } : {}),
        },
      }),
      ...(role !== undefined
        ? [prisma.user.update({ where: { id: membership.userId }, data: { role } })]
        : []),
      ...(active !== undefined
        ? [prisma.user.update({ where: { id: membership.userId }, data: { active } })]
        : []),
    ]);

    const finalOverrides =
      overrides ?? ((membership.permissions as PermissionOverrides | null) || { granted: [], revoked: [] });

    return NextResponse.json({
      success: true,
      message: "Actualizado correctamente",
      member: {
        id: membership.id,
        role: finalRole,
        active: active ?? membership.user.active,
        permissionOverrides: finalOverrides,
        permissions: effectivePermissions(finalRole, finalOverrides),
      },
    });
  } catch (error) {
    console.error("[API/TEAM/PATCH] Error:", error);
    return NextResponse.json({ error: "Error actualizando miembro" }, { status: 500 });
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

    // SUPER_ADMIN and GERENTE can manage team
    if (session.user.role !== "GERENTE" && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Solo el gerente o super admin puede eliminar miembros" }, { status: 403 });
    }

    const { id } = await params;
    const { organizationId, role: userRole } = session.user;

    const where = userRole === "SUPER_ADMIN" ? { id } : { id, organizationId: organizationId! };
    const membership = await prisma.membership.findFirst({
      where,
      include: { user: true },
    });

    if (!membership) {
      return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });
    }

    // No permitir eliminarse a sí mismo
    if (membership.userId === session.user.id) {
      return NextResponse.json({ error: "No puedes eliminarte a ti mismo" }, { status: 400 });
    }

    // Eliminar membership (el usuario queda en BD para auditoría)
    await prisma.membership.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Miembro eliminado de la organización" });
  } catch (error) {
    console.error("[API/TEAM/DELETE] Error:", error);
    return NextResponse.json({ error: "Error eliminando miembro" }, { status: 500 });
  }
}