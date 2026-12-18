"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  FileText,
  Package,
  Hammer,
  Box,
  Truck,
  Settings,
  BarChart3,
  CreditCard,
  ClipboardList,
  LogOut,
  X,
} from "lucide-react";
import { Role } from "@prisma/client";
import { effectivePermissions, Permission } from "@/lib/permissions";

// Cada entrada se muestra si el login tiene el permiso (rol + credenciales
// extra/menos que le haya dado el gerente en Configuración > Equipo).
const navigation: { name: string; href: string; icon: any; permission: Permission | Permission[] }[] = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "analytics:view" },
  { name: "Clientes", href: "/dashboard/clientes", icon: Users, permission: "clients:view" },
  { name: "Presupuestos", href: "/dashboard/presupuestos", icon: FileText, permission: "quotes:view" },
  { name: "Proyectos", href: "/dashboard/proyectos", icon: Package, permission: "projects:view" },
  { name: "Corte 2D", href: "/dashboard/corte", icon: Hammer, permission: "cutting:view" },
  { name: "Stock", href: "/dashboard/stock", icon: Box, permission: "stock:view" },
  { name: "Proveedores", href: "/dashboard/proveedores", icon: Truck, permission: ["suppliers:view", "purchasing:view"] },
  { name: "Compras", href: "/dashboard/compras", icon: ClipboardList, permission: "purchasing:create" },
  { name: "Facturación", href: "/dashboard/facturacion", icon: CreditCard, permission: "billing:view" },
  { name: "Albaranes", href: "/dashboard/albaranes", icon: ClipboardList, permission: ["billing:view", "purchasing:view"] },
  { name: "Analíticas", href: "/dashboard/analiticas", icon: BarChart3, permission: "analytics:view" },
  { name: "Configuración", href: "/dashboard/configuracion", icon: Settings, permission: "settings:view" },
];

interface SidebarProps {
  role: Role;
  permissions?: string[];
  userName: string;
  userEmail: string;
  /** Cajón abierto en móvil (en escritorio siempre visible). */
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ role, permissions, userName, userEmail, open = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const effective = permissions && permissions.length > 0 ? permissions : effectivePermissions(role, null);
  const allowedItems = navigation.filter((item) =>
    Array.isArray(item.permission)
      ? item.permission.some((perm) => effective.includes(perm))
      : effective.includes(item.permission)
  );

  return (
    <>
      {/* Fondo oscuro al abrir el cajón en móvil */}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}
    <aside
      className={cn(
        "fixed left-0 top-0 z-50 h-dvh w-64 max-w-[85vw] border-r bg-card transition-transform duration-300 lg:z-40 lg:translate-x-0",
        open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
      )}
      aria-label="Barra lateral"
    >
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center border-b px-4">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-walnut flex items-center justify-center">
              <svg className="h-5 w-5 text-cream" viewBox="0 0 120 120" fill="none">
                <rect x="10" y="10" width="100" height="100" rx="18" fill="currentColor"/>
                <circle cx="63" cy="64" r="23" fill="none" stroke="currentColor" strokeWidth="13"
                  strokeDasharray="108 37" strokeDashoffset="18" strokeLinecap="round"
                  transform="rotate(-40 63 64)"/>
                <path d="M16 60 L60 16" stroke="#E8A33D" strokeWidth="9" strokeLinecap="round" fill="none"/>
              </svg>
            </div>
            <span className="font-display font-bold text-xl text-foreground">Carpideck</span>
          </Link>
          <Button variant="ghost" size="icon" className="lg:hidden ml-auto" onClick={onClose} aria-label="Cerrar menú">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 p-4 overflow-y-auto" role="navigation" aria-label="Navegación principal">
          {allowedItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* User footer: nombre y cierre de sesión abajo a la izquierda */}
        <div className="border-t p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-walnut/10 flex items-center justify-center">
              <span className="text-sm font-medium text-walnut">
                {userName.split(" ").map((n) => n[0]).join("").toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </Button>
        </div>
      </div>
    </aside>
    </>
  );
}