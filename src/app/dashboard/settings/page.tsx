
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole(["school_admin"]);

  return (
    <ModulePage
      title="School Settings"
      description="Configure school identity and foundational administrative settings."
      capabilities={[
        "School profile",
        "Academic configuration",
        "Grading configuration",
        "Operational preferences",
      ]}
    />
  );
}
