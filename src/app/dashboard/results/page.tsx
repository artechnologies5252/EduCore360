import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
    "teacher",
    "student",
    "parent",
  ]);

  return (
    <ModulePage
      title="Examinations & Results"
      description="Manage examinations, assessments, grading and published results."
      capabilities={[
        "Examination setup",
        "Assessment entry",
        "Grading scales",
        "Result review and publication",
      ]}
    />
  );
}
