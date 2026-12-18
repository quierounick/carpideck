"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function NuevaFacturaRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/dashboard/facturacion";

  useEffect(() => {
    router.push(`/dashboard/facturacion?new=true&from=${encodeURIComponent(from)}`);
  }, [router, from]);

  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-walnut mx-auto mb-4" />
        <p className="text-muted-foreground">Redirigiendo a nueva factura...</p>
        <p className="text-sm text-muted-foreground mt-2">
          <Link href={from} className="text-walnut hover:underline">
            Volver
          </Link>
        </p>
      </div>
    </div>
  );
}