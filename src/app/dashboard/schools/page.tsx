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

  const { data: isSuperAdmin, error: roleError } =
    await supabase.rpc("is_super_admin");

  if (roleError) {
    console.error("SUPER ADMIN CHECK FAILED:", roleError);
    throw new Error("Unable to verify administrator permissions.");
  }

  if (isSuperAdmin !== true) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  const { data: schools, error } = await admin
    .from("schools")
    .select(
      "id, name, code, email, phone, address, status, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("SCHOOLS DATABASE QUERY FAILED:", {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    throw new Error("Unable to load registered schools.");
  }

  return <SchoolsClient schools={schools || []} />;
}
