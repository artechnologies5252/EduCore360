
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
  ]);

  return (
    <ModulePage
      title="Parents & Guardians"
      description="Maintain guardian profiles and securely link guardians to students."
      capabilities={[
        "Guardian directory",
        "Student–guardian relationships",
        "Emergency contact details",
        "Parent portal access",
      ]}
    />
  );
}
