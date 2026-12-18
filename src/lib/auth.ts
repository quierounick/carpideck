import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { Role } from "@prisma/client";
import { effectivePermissions, PermissionOverrides } from "@/lib/permissions";

export const { handlers, signIn, signOut, auth } = NextAuth({
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 días
  },
  cookies: {
    sessionToken: {
      name: "carpideck.session",
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      },
    },
    callbackUrl: {
      name: "carpideck.callback",
      options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
    },
    csrfToken: {
      name: "carpideck.csrf",
      options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
    },
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
        remember: { label: "Recordarme", type: "checkbox" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
          include: { memberships: { include: { organization: true } } },
        });

        if (!user || !user.active || !user.passwordHash) return null;

        const valid = await verifyPassword(credentials.password as string, user.passwordHash);
        if (!valid) return null;

        // SUPER_ADMIN can log in without organization membership
        if (user.role === "SUPER_ADMIN") {
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            permissions: effectivePermissions(user.role, null),
            organizationId: null,
            organizationName: "Super Admin",
          };
        }

        // Si el usuario pertenece a varias organizaciones, toma la primera activa
        // En el futuro: permitir selección de organización
        const membership = user.memberships[0];
        if (!membership) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: membership.role,
          permissions: effectivePermissions(membership.role, membership.permissions as PermissionOverrides | null),
          organizationId: membership.organizationId,
          organizationName: membership.organization.name,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.permissions = (user as any).permissions;
        token.organizationId = user.organizationId;
        token.organizationName = user.organizationName;
      }
      if (trigger === "update" && session) {
        token.role = session.role;
        token.organizationId = session.organizationId;
      }
      // Refrescar rol y credenciales desde la BD en cada petición: si el
      // gerente cambia el rol o da/quita permisos a un login, surte efecto
      // en la siguiente petición, sin obligarle a cerrar sesión.
      if (token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            include: { memberships: { include: { organization: true } } },
          });
          if (dbUser) {
            if (dbUser.role === "SUPER_ADMIN") {
              token.role = dbUser.role;
              token.permissions = effectivePermissions(dbUser.role, null);
            } else {
              const membership =
                dbUser.memberships.find((m) => m.organizationId === token.organizationId) ||
                dbUser.memberships[0];
              if (membership) {
                token.role = membership.role;
                token.permissions = effectivePermissions(
                  membership.role,
                  membership.permissions as PermissionOverrides | null
                );
                token.organizationId = membership.organizationId;
                token.organizationName = membership.organization.name;
              }
            }
          }
        } catch {
          // Si la BD no responde, se conserva lo que traía el token.
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.permissions = (token.permissions as string[]) || [];
        session.user.organizationId = token.organizationId as string;
        session.user.organizationName = token.organizationName as string;
      }
      return session;
    },
    async authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith("/dashboard");
      const isOnLogin = nextUrl.pathname.startsWith("/login");

      if (isOnLogin) {
        if (isLoggedIn) return Response.redirect(new URL("/dashboard", nextUrl));
        return true;
      }

      if (isOnDashboard) {
        if (!isLoggedIn) return Response.redirect(new URL("/login", nextUrl));
        return true;
      }

      return true;
    },
  },
});

declare module "next-auth" {
  interface User {
    role: Role;
    permissions?: string[];
    organizationId: string | null;
    organizationName: string;
  }
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      permissions: string[];
      organizationId: string | null;
      organizationName: string;
    };
  }
}