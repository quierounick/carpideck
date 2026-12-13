import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ComprasPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">Compras</h1>
        <p className="text-muted-foreground">Pedidos a proveedores y seguimiento de entregas</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Módulo en desarrollo (Fase 2)</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          La gestión de pedidos de compra y albaranes de proveedores llegará en la Fase 2 del
          roadmap. El esquema de datos ya está preparado (PurchaseOrder, SupplierDeliveryNote con OCR).
        </CardContent>
      </Card>
    </div>
  );
}
