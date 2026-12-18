"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import {
  Package,
  FileText,
  Box,
  TrendingUp,
  ArrowUpRight,
  Users,
  Hammer,
} from "lucide-react";
import { Role } from "@prisma/client";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  href?: string;
  color?: string;
}

function StatCard({ title, value, icon, trend, href, color = "walnut" }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className={`h-10 w-10 rounded-lg bg-${color}/10 flex items-center justify-center text-${color}`}>
          {icon}
        </span>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {trend && (
          <p className="text-xs text-muted-foreground mt-1">{trend}</p>
        )}
        {href && (
          <Link href={href} className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline">
            Ver todos <ArrowUpRight className="h-3 w-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

interface QuoteItem {
  id: string;
  number: string;
  status: string;
  total: number;
  client: { name: string };
  createdAt: Date | string;
}

interface DashboardClientProps {
  role: Role;
  stats: {
    activeProjects: number;
    pendingQuotes: number;
    lowStockMaterials: number;
  };
  recentQuotes: QuoteItem[];
}

export function DashboardClient({ role, stats, recentQuotes }: DashboardClientProps) {
  const isGerente = role === "GERENTE";

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">Panel de control</h1>
        <p className="text-muted-foreground mt-1">
          Resumen de tu taller: proyectos, presupuestos y stock
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Proyectos activos"
          value={stats.activeProjects}
          icon={<Package className="h-5 w-5" />}
          trend={isGerente ? "+12% vs mes anterior" : undefined}
          href="/dashboard/proyectos"
          color="walnut"
        />
        <StatCard
          title="Presupuestos pendientes"
          value={stats.pendingQuotes}
          icon={<FileText className="h-5 w-5" />}
          trend={isGerente ? "3 por vencer" : undefined}
          href="/dashboard/presupuestos"
          color="oak"
        />
        <StatCard
          title="Stock bajo mínimo"
          value={stats.lowStockMaterials}
          icon={<Box className="h-5 w-5" />}
          trend={stats.lowStockMaterials > 0 ? "¡Requiere atención!" : "Todo OK"}
          href="/dashboard/stock"
          color={stats.lowStockMaterials > 0 ? "destructive" : "success"}
        />
        {isGerente && (
          <StatCard
            title="Margen medio"
            value="28.5%"
            icon={<TrendingUp className="h-5 w-5" />}
            trend="+2.1 pts vs mes anterior"
            href="/dashboard/analiticas"
            color="amber"
          />
        )}
      </div>

      {/* Quick actions based on role */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-oak" />
              Nuevo presupuesto
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Crea un presupuesto rápido desde plantilla</p>
            <Button asChild>
              <Link href="/dashboard/presupuestos/nuevo">Crear presupuesto</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Hammer className="h-5 w-5 text-amber" />
              Plan de corte
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Optimiza el despiece de tableros</p>
            <Button asChild variant="outline">
              <Link href="/dashboard/corte/crear">Nuevo despiece</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-walnut" />
              Nuevo proyecto
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Inicia un proyecto desde presupuesto aceptado</p>
            <Button asChild variant="outline">
              <Link href="/dashboard/proyectos/crear">Crear proyecto</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Últimos presupuestos</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/presupuestos">Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentQuotes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No hay presupuestos aún</p>
              <Button asChild className="mt-4">
                <Link href="/dashboard/presupuestos/nuevo">Crear el primero</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentQuotes.map((quote) => (
                <div
                  key={quote.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <FileText className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{quote.number}</p>
                      <p className="text-sm text-muted-foreground">{quote.client.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      quote.status === "ACEPTADO" ? "bg-green-100 text-green-800" :
                      quote.status === "ENVIADO" ? "bg-blue-100 text-blue-800" :
                      quote.status === "RECHAZADO" ? "bg-red-100 text-red-800" :
                      "bg-gray-100 text-gray-800"
                    }`}>
                      {quote.status}
                    </span>
                    <span className="font-medium tabular-nums">{formatCurrency(quote.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}