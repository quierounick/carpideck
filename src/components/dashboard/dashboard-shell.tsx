"use client";

import { useState } from "react";
import { Role } from "@prisma/client";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Header } from "@/components/dashboard/header";

interface DashboardShellProps {
  role: Role;
  permissions?: string[];
  userName: string;
  userEmail: string;
  children: React.ReactNode;
}

/** Armazón del panel: en escritorio la barra lateral es fija; en móvil
 *  se oculta y se abre como cajón con el botón hamburguesa del header. */
export function DashboardShell({ role, permissions, userName, userEmail, children }: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        role={role}
        permissions={permissions}
        userName={userName}
        userEmail={userEmail}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="min-w-0 lg:ml-64">
        <Header userName={userName} userEmail={userEmail} role={role} onMenu={() => setSidebarOpen(true)} />
        <main className="p-4 sm:p-6" id="main-content" role="main">
          {children}
        </main>
      </div>
    </div>
  );
}
