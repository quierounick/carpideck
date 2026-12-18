// Catálogo de permisos y matriz por rol (sin dependencias de servidor,
// para poder usarlo también en el cliente, p. ej. Configuración > Equipo).
//
// Cada login tiene los permisos de su rol, y el gerente puede dar más o
// menos credenciales a un login concreto con overrides guardados en
// Membership.permissions: { granted: [...], revoked: [...] }.

export type RoleName = "GERENTE" | "COMERCIAL" | "CARPINTERO" | "SUPER_ADMIN";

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
  | "purchasing:pay"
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

export const ALL_PERMISSIONS: Permission[] = [
  "dashboard:view",
  "clients:view", "clients:create", "clients:edit", "clients:delete",
  "quotes:view", "quotes:create", "quotes:edit", "quotes:delete", "quotes:pdf",
  "projects:view", "projects:create", "projects:edit", "projects:delete", "projects:assign",
  "cutting:view", "cutting:create", "cutting:edit", "cutting:pdf",
  "stock:view", "stock:edit", "stock:movements",
  "suppliers:view", "suppliers:create", "suppliers:edit", "suppliers:delete",
  "purchasing:view", "purchasing:create", "purchasing:receive", "purchasing:ocr", "purchasing:pay",
  "billing:view", "billing:create", "billing:edit", "billing:verifactu",
  "analytics:view",
  "settings:view", "settings:edit",
  "users:view", "users:create", "users:edit", "users:delete",
];

const FULL_ACCESS: Permission[] = [...ALL_PERMISSIONS];

export const rolePermissions: Record<RoleName, Permission[]> = {
  SUPER_ADMIN: FULL_ACCESS,
  GERENTE: FULL_ACCESS,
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

export interface PermissionOverrides {
  granted?: string[];
  revoked?: string[];
}

/** Permisos efectivos de un login: los de su rol, más los concedidos,
 *  menos los revocados por el gerente. */
export function effectivePermissions(
  role: RoleName,
  overrides?: PermissionOverrides | null
): Permission[] {
  const base = new Set<Permission>(rolePermissions[role] ?? []);
  for (const p of overrides?.granted ?? []) {
    if ((ALL_PERMISSIONS as string[]).includes(p)) base.add(p as Permission);
  }
  for (const p of overrides?.revoked ?? []) {
    base.delete(p as Permission);
  }
  return Array.from(base);
}

/** Overrides que hay que guardar para que un login tenga exactamente
 *  `selected` partiendo de la matriz de su rol. */
export function overridesForSelection(
  role: RoleName,
  selected: string[]
): PermissionOverrides {
  const base = new Set<string>(rolePermissions[role] ?? []);
  const sel = new Set(selected.filter((p) => (ALL_PERMISSIONS as string[]).includes(p)));
  return {
    granted: Array.from(sel).filter((p) => !base.has(p)),
    revoked: Array.from(base).filter((p) => !sel.has(p)),
  };
}

export interface PermissionGroup {
  title: string;
  permissions: { value: Permission; label: string }[];
}

/** Grupos con etiquetas en español para la pantalla de credenciales. */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    title: "Panel y cifras",
    permissions: [
      { value: "dashboard:view", label: "Ver panel principal" },
      { value: "analytics:view", label: "Ver cifras y márgenes (totales, costes, precios)" },
    ],
  },
  {
    title: "Clientes",
    permissions: [
      { value: "clients:view", label: "Ver clientes" },
      { value: "clients:create", label: "Crear clientes" },
      { value: "clients:edit", label: "Editar clientes" },
      { value: "clients:delete", label: "Eliminar clientes" },
    ],
  },
  {
    title: "Presupuestos",
    permissions: [
      { value: "quotes:view", label: "Ver presupuestos" },
      { value: "quotes:create", label: "Crear presupuestos" },
      { value: "quotes:edit", label: "Editar presupuestos y cambiar estado" },
      { value: "quotes:delete", label: "Eliminar presupuestos" },
      { value: "quotes:pdf", label: "Descargar PDF de presupuesto" },
    ],
  },
  {
    title: "Proyectos",
    permissions: [
      { value: "projects:view", label: "Ver proyectos" },
      { value: "projects:create", label: "Crear proyectos" },
      { value: "projects:edit", label: "Editar proyectos y fases" },
      { value: "projects:delete", label: "Eliminar proyectos" },
      { value: "projects:assign", label: "Asignar fases a personas" },
    ],
  },
  {
    title: "Corte 2D",
    permissions: [
      { value: "cutting:view", label: "Ver planes de corte e historial" },
      { value: "cutting:create", label: "Optimizar y guardar cortes" },
      { value: "cutting:edit", label: "Editar/aprobar planes de corte" },
      { value: "cutting:pdf", label: "Descargar PDF del plan de corte" },
    ],
  },
  {
    title: "Stock",
    permissions: [
      { value: "stock:view", label: "Ver stock y materiales" },
      { value: "stock:edit", label: "Editar materiales y stock" },
      { value: "stock:movements", label: "Registrar movimientos de stock" },
    ],
  },
  {
    title: "Proveedores y compras",
    permissions: [
      { value: "suppliers:view", label: "Ver proveedores" },
      { value: "suppliers:create", label: "Crear proveedores" },
      { value: "suppliers:edit", label: "Editar proveedores" },
      { value: "suppliers:delete", label: "Eliminar proveedores" },
      { value: "purchasing:view", label: "Ver pedidos y albaranes de proveedor" },
      { value: "purchasing:create", label: "Crear pedidos de compra" },
      { value: "purchasing:receive", label: "Recibir mercancía (albaranes de proveedor)" },
      { value: "purchasing:ocr", label: "Subir albaranes con OCR" },
      { value: "purchasing:pay", label: "Marcar albaranes de proveedor como pagados" },
    ],
  },
  {
    title: "Facturación",
    permissions: [
      { value: "billing:view", label: "Ver facturas y albaranes de salida" },
      { value: "billing:create", label: "Crear facturas y albaranes" },
      { value: "billing:edit", label: "Editar/anular facturas" },
      { value: "billing:verifactu", label: "VeriFactu" },
    ],
  },
  {
    title: "Configuración y equipo",
    permissions: [
      { value: "settings:view", label: "Ver configuración" },
      { value: "settings:edit", label: "Editar configuración (empresa, IVA, series)" },
      { value: "users:view", label: "Ver equipo" },
      { value: "users:create", label: "Invitar usuarios" },
      { value: "users:edit", label: "Editar credenciales de otros logins" },
      { value: "users:delete", label: "Eliminar usuarios del equipo" },
    ],
  },
];
