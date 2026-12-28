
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
      title="Teachers"
      description="Teacher profiles, subject assignments and teaching responsibilities."
      capabilities={[
        "Teacher directory",
        "Teacher profiles",
        "Subject and class assignments",
        "Teaching workload",
      ]}
    />
  );
}
