import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import {
  Permission,
  rolePermissions,
  effectivePermissions,
} from "@/lib/permissions";

export type { Permission } from "@/lib/permissions";
export { ALL_PERMISSIONS, PERMISSION_GROUPS, effectivePermissions, overridesForSelection } from "@/lib/permissions";

/** Usuario de sesión con sus permisos efectivos ya resueltos. */
export interface SessionUserLike {
  role: Role;
  permissions?: string[];
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

/**
 * ¿Tiene este login el permiso? Usa los permisos efectivos de la sesión
 * (rol + credenciales extra/menos que le haya dado el gerente), que se
 * refrescan desde la BD en cada petición. Si la sesión no los trae,
 * cae a la matriz del rol.
 */
export function can(user: SessionUserLike, permission: Permission): boolean {
  if (user.permissions) return user.permissions.includes(permission);
  return hasPermission(user.role, permission);
}

/** Respuesta 403 estándar para endpoints sin permiso. */
export function forbidden() {
  return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
}

/**
 * ¿Puede ver datos financieros (totales, márgenes, costes, precios)?
 * Se apoya en "analytics:view": gerente y comercial lo tienen por rol,
 * el carpintero no, salvo que el gerente se lo conceda a su login.
 */
export function canViewFinancials(user: SessionUserLike): boolean {
  return can(user, "analytics:view");
}

export function requirePermission(permission: Permission) {
  return async function (request: Request) {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    if (!can(session.user, permission)) {
      return NextResponse.json({ error: "Sin permisos" }, { status: 403 });
    }
    return null; // OK
  };
}

export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

export async function getCurrentOrganizationId() {
  const session = await auth();
  return session?.user?.organizationId ?? null;
}

export function getDashboardRoute(role: Role): string {
  switch (role) {
    case "SUPER_ADMIN": return "/dashboard";
    case "GERENTE": return "/dashboard";
    case "COMERCIAL": return "/dashboard/presupuestos";
    case "CARPINTERO": return "/dashboard/proyectos";
    default: return "/dashboard";
  }
}
