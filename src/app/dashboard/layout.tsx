
import { redirect } from "next/navigation";
import Sidebar from "@/components/dashboard/sidebar";
import Topbar from "@/components/dashboard/topbar";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Check whether the authenticated user's account is active.
  const { data: profile, error } = await supabase
    .from("user_profiles")
    .select("status")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (error || !profile || profile.status !== "active") {
    redirect("/login?reason=account_disabled");
  }

  return (
    <div className="min-h-screen">
      <div className="fixed inset-y-0 left-0 z-20 hidden lg:block">
        <Sidebar />
      </div>

      <div className="lg:pl-72">
        <Topbar email={user.email || "EduCore360 user"} />

        <main className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
