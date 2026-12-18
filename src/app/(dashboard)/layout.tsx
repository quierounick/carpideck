import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Toaster } from "@/components/ui/toaster";
import { Role } from "@prisma/client";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const { name, email, role, permissions } = session.user;

  return (
    <>
      <DashboardShell role={role as Role} permissions={permissions} userName={name} userEmail={email}>
        {children}
      </DashboardShell>
      <Toaster />
    </>
  );
}
