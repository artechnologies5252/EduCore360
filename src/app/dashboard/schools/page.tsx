
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import SchoolsClient from "./schools-client";

export default async function SchoolsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Verify platform administrator privileges.
  const { data: isSuperAdmin, error: roleError } =
    await supabase.rpc("is_super_admin");

  if (roleError || isSuperAdmin !== true) {
    redirect("/dashboard");
  }

  // Load schools after authorization.
  const admin = createAdminClient();

  const { data: schools, error } = await admin
    .from("schools")
    .select(
      "id, name, code, email, phone, address, status, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Unable to load registered schools.");
  }

  return (
    <SchoolsClient schools={schools || []} />
  );
}
