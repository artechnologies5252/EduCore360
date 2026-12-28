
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
      title="Assignments"
      description="Publish class assignments and manage student submissions and teacher feedback."
      capabilities={[
        "Create assignments",
        "Student submissions",
        "Teacher grading",
        "Feedback and status",
      ]}
    />
  );
}
