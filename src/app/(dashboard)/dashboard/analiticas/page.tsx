import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AnaliticasPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">Analíticas</h1>
        <p className="text-muted-foreground">Márgenes presupuestado vs. real y desviaciones</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Módulo en desarrollo (Fase 2)</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          El panel de analíticas con comparativa de márgenes presupuestados frente a reales
          llegará en la Fase 2 del roadmap.
        </CardContent>
      </Card>
    </div>
  );
}
