import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export const runtime = "nodejs"

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  console.log("[middleware] Path:", pathname)

  const publicPaths = ["/login", "/register", "/reset-password", "/api/auth", "/api/pdf", "/api/suppliers", "/api/cutting", "/api/config", "/api/storage", "/api/quotes", "/api/clients", "/api/projects", "/api/materials", "/api/invoices", "/api/delivery-notes"]
  const isPublicPath = publicPaths.some((path) => pathname.startsWith(path))
  console.log("[middleware] isPublicPath:", isPublicPath)

  // Si es ruta pública, no verificar auth
  if (isPublicPath) {
    console.log("[middleware] Public path, passing through")
    return NextResponse.next()
  }

  const session = await auth()
  console.log("[middleware] Session:", session?.user?.email)

  if (!session && !isPublicPath) {
    const callbackUrl = encodeURIComponent(pathname)
    return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, request.url))
  }

  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  if (session && pathname.startsWith("/dashboard")) {
    const role = session.user.role
    // SUPER_ADMIN has access to everything
    if (role === "SUPER_ADMIN") {
      return NextResponse.next()
    }
    const allowedRoutes: Record<string, string[]> = {
      GERENTE: ["/dashboard", "/dashboard/clientes", "/dashboard/presupuestos", "/dashboard/proyectos", "/dashboard/corte", "/dashboard/stock", "/dashboard/proveedores", "/dashboard/compras", "/dashboard/facturacion", "/dashboard/analiticas", "/dashboard/configuracion"],
      COMERCIAL: ["/dashboard", "/dashboard/clientes", "/dashboard/presupuestos", "/dashboard/proyectos", "/dashboard/corte", "/dashboard/stock"],
      CARPINTERO: ["/dashboard", "/dashboard/proyectos", "/dashboard/corte", "/dashboard/stock", "/dashboard/proveedores"],
    }

    const allowed = allowedRoutes[role] || []
    const hasAccess = allowed.some((route) => pathname.startsWith(route))

    if (!hasAccess) {
      const fallback = allowed[0] || "/dashboard"
      return NextResponse.redirect(new URL(fallback, request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.png$).*)"],
}
