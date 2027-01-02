
import Sidebar from "@/components/dashboard/sidebar";
import Topbar from "@/components/dashboard/topbar";
import { requireUserContext } from "@/lib/auth/require-user-context";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await requireUserContext();

  return (
    <div className="min-h-screen">
      <div className="fixed inset-y-0 left-0 z-20 hidden lg:block">
        <Sidebar
          roleNames={context.roleNames}
          isSuperAdmin={context.isSuperAdmin}
          schoolId={context.schoolId}
        />
      </div>

      <div className="lg:pl-72">
        <Topbar
          name={context.fullName}
          email={context.email || "EduCore360 user"}
        />

        <main className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
