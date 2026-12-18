"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function NuevoPresupuestoRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/dashboard/presupuestos";

  useEffect(() => {
    router.push(`/dashboard/presupuestos?new=true&from=${encodeURIComponent(from)}`);
  }, [router, from]);

  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-walnut mx-auto mb-4" />
        <p className="text-muted-foreground">Redirigiendo a nuevo presupuesto...</p>
        <p className="text-sm text-muted-foreground mt-2">
          <Link href={from} className="text-walnut hover:underline">
            Volver
          </Link>
        </p>
      </div>
    </div>
  );
}