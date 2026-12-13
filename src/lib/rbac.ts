import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export type Permission =
  | "dashboard:view"
  | "clients:view"
  | "clients:create"
  | "clients:edit"
  | "clients:delete"
  | "quotes:view"
  | "quotes:create"
  | "quotes:edit"
  | "quotes:delete"
  | "quotes:pdf"
  | "projects:view"
  | "projects:create"
  | "projects:edit"
  | "projects:delete"
  | "projects:assign"
  | "cutting:view"
  | "cutting:create"
  | "cutting:edit"
  | "cutting:pdf"
  | "stock:view"
  | "stock:edit"
  | "stock:movements"
  | "suppliers:view"
  | "suppliers:create"
  | "suppliers:edit"
  | "suppliers:delete"
  | "purchasing:view"
  | "purchasing:create"
  | "purchasing:receive"
  | "purchasing:ocr"
  | "billing:view"
  | "billing:create"
  | "billing:edit"
  | "billing:verifactu"
  | "analytics:view"
  | "settings:view"
  | "settings:edit"
  | "users:view"
  | "users:create"
  | "users:edit"
  | "users:delete";

const rolePermissions: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "dashboard:view",
    "clients:view", "clients:create", "clients:edit", "clients:delete",
    "quotes:view", "quotes:create", "quotes:edit", "quotes:delete", "quotes:pdf",
    "projects:view", "projects:create", "projects:edit", "projects:delete", "projects:assign",
    "cutting:view", "cutting:create", "cutting:edit", "cutting:pdf",
    "stock:view", "stock:edit", "stock:movements",
    "suppliers:view", "suppliers:create", "suppliers:edit", "suppliers:delete",
    "purchasing:view", "purchasing:create", "purchasing:receive", "purchasing:ocr",
    "billing:view", "billing:create", "billing:edit", "billing:verifactu",
    "analytics:view",
    "settings:view", "settings:edit",
    "users:view", "users:create", "users:edit", "users:delete",
  ],
  GERENTE: [
    "dashboard:view",
    "clients:view", "clients:create", "clients:edit", "clients:delete",
    "quotes:view", "quotes:create", "quotes:edit", "quotes:delete", "quotes:pdf",
    "projects:view", "projects:create", "projects:edit", "projects:delete", "projects:assign",
    "cutting:view", "cutting:create", "cutting:edit", "cutting:pdf",
    "stock:view", "stock:edit", "stock:movements",
    "suppliers:view", "suppliers:create", "suppliers:edit", "suppliers:delete",
    "purchasing:view", "purchasing:create", "purchasing:receive", "purchasing:ocr",
    "billing:view", "billing:create", "billing:edit", "billing:verifactu",
    "analytics:view",
    "settings:view", "settings:edit",
    "users:view", "users:create", "users:edit", "users:delete",
  ],
  COMERCIAL: [
    "dashboard:view",
    "clients:view", "clients:create", "clients:edit",
    "quotes:view", "quotes:create", "quotes:edit", "quotes:pdf",
    "projects:view",
    "cutting:view",
    "stock:view",
    "suppliers:view",
    "purchasing:view",
    "billing:view",
    "analytics:view",
  ],
  CARPINTERO: [
    "dashboard:view",
    "projects:view",
    "cutting:view", "cutting:create", "cutting:edit", "cutting:pdf",
    "stock:view", "stock:movements",
    "purchasing:view", "purchasing:receive",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function requirePermission(permission: Permission) {
  return async function (request: Request) {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    if (!hasPermission(session.user.role, permission)) {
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