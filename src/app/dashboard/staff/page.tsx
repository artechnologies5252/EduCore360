
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
  ]);

  return (
    <ModulePage
      title="Staff & Roles"
      description="Manage non-teaching staff, user profiles and school role assignments."
      capabilities={[
        "Staff directory",
        "User profile administration",
        "Role assignment",
        "Access review",
      ]}
    />
  );
}
