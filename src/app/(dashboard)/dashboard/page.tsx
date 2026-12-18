import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const { organizationId, role } = session.user;

  // SUPER_ADMIN can see all data across organizations
  const orgFilter = organizationId ? { organizationId } : {};

  // Obtener estadísticas básicas para el dashboard
  const [
    activeProjects,
    pendingQuotes,
    recentQuotes,
  ] = await Promise.all([
    prisma.project.count({ where: { ...orgFilter, status: "ACTIVO" } }),
    prisma.quote.count({ where: { ...orgFilter, status: { in: ["BORRADOR", "ENVIADO"] } } }),
    prisma.quote.findMany({
      where: orgFilter,
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { client: true },
    }),
  ]);

  // Stock bajo se calcularía en el cliente o via API dedicada
  const lowStockMaterials = 0;

  return <DashboardClient
    role={role}
    stats={{ activeProjects, pendingQuotes, lowStockMaterials }}
    recentQuotes={recentQuotes}
  />;
}