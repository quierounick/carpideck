"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import { Role } from "@prisma/client";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["GERENTE", "SUPER_ADMIN"] as Role[] },
  { name: "Clientes", href: "/dashboard/clientes", icon: Users, roles: ["GERENTE", "COMERCIAL", "SUPER_ADMIN"] as Role[] },
  { name: "Presupuestos", href: "/dashboard/presupuestos", icon: FileText, roles: ["GERENTE", "COMERCIAL", "SUPER_ADMIN"] as Role[] },
  { name: "Proyectos", href: "/dashboard/proyectos", icon: Package, roles: ["GERENTE", "COMERCIAL", "CARPINTERO", "SUPER_ADMIN"] as Role[] },
  { name: "Corte 2D", href: "/dashboard/corte", icon: Hammer, roles: ["GERENTE", "CARPINTERO", "SUPER_ADMIN"] as Role[] },
  { name: "Stock", href: "/dashboard/stock", icon: Box, roles: ["GERENTE", "CARPINTERO", "SUPER_ADMIN"] as Role[] },
  { name: "Proveedores", href: "/dashboard/proveedores", icon: Truck, roles: ["GERENTE", "CARPINTERO", "SUPER_ADMIN"] as Role[] },
  { name: "Compras", href: "/dashboard/compras", icon: ClipboardList, roles: ["GERENTE", "SUPER_ADMIN"] as Role[] },
  { name: "Facturación", href: "/dashboard/facturacion", icon: CreditCard, roles: ["GERENTE", "SUPER_ADMIN"] as Role[] },
  { name: "Analíticas", href: "/dashboard/analiticas", icon: BarChart3, roles: ["GERENTE", "SUPER_ADMIN"] as Role[] },
  { name: "Configuración", href: "/dashboard/configuracion", icon: Settings, roles: ["GERENTE", "SUPER_ADMIN"] as Role[] },
];

interface SidebarProps {
  role: Role;
  userName: string;
  userEmail: string;
}

export function Sidebar({ role, userName, userEmail }: SidebarProps) {
  const pathname = usePathname();
  const allowedItems = navigation.filter((item) => item.roles.includes(role));

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r bg-card transition-all lg:translate-x-0">
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center justify-center border-b px-4">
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
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 p-4 overflow-y-auto" role="navigation" aria-label="Navegación principal">
          {allowedItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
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

        {/* User footer */}
        <div className="border-t p-4">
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
        </div>
      </div>
    </aside>
  );
}