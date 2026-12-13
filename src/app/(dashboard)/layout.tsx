import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Header } from "@/components/dashboard/header";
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

  const { name, email, role } = session.user;

  return (
    <div className="min-h-screen bg-background">
      <Sidebar role={role as Role} userName={name} userEmail={email} />
      <div className="lg:ml-64">
        <Header userName={name} userEmail={email} role={role} />
        <main className="p-4 lg:p-6" id="main-content" role="main">
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}