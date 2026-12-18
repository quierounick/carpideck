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
    // Rutas del panel por permiso efectivo del login (rol + credenciales
    // extra/menos que le haya dado el gerente), alineadas con el sidebar.
    // Ojo: "/dashboard" debe coincidir exacto; si se usa como prefijo,
    // cualquier rol con acceso al panel entra en todas las secciones.
    const routePermissions: Record<string, string | string[]> = {
      "/dashboard/clientes": "clients:view",
      "/dashboard/presupuestos": "quotes:view",
      "/dashboard/proyectos": "projects:view",
      "/dashboard/corte": "cutting:view",
      "/dashboard/stock": "stock:view",
      "/dashboard/proveedores": ["suppliers:view", "purchasing:view"],
      "/dashboard/compras": "purchasing:create",
      "/dashboard/facturacion": "billing:view",
      "/dashboard/albaranes": ["billing:view", "purchasing:view"],
      "/dashboard/analiticas": "analytics:view",
      "/dashboard/configuracion": "settings:view",
    }
    const roleHome: Record<string, string> = {
      GERENTE: "/dashboard",
      COMERCIAL: "/dashboard/presupuestos",
      CARPINTERO: "/dashboard/proyectos",
    }

    const permissions: string[] = (session.user as any).permissions || []
    const isDashboardHome = pathname === "/dashboard"
    const matchedRoute = Object.keys(routePermissions).find(
      (route) => pathname === route || pathname.startsWith(route + "/")
    )
    const hasAccess = isDashboardHome
      ? role === "GERENTE" || permissions.includes("analytics:view")
      : matchedRoute
        ? (Array.isArray(routePermissions[matchedRoute])
            ? (routePermissions[matchedRoute] as string[]).some((perm) => permissions.includes(perm))
            : permissions.includes(routePermissions[matchedRoute] as string))
        : false

    if (!hasAccess) {
      return NextResponse.redirect(new URL(roleHome[role] || "/dashboard", request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.png$).*)"],
}
