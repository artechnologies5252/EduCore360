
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
      title="Attendance"
      description="Manage attendance sessions and student attendance records."
      capabilities={[
        "Create attendance sessions",
        "Record daily attendance",
        "Review attendance history",
        "Attendance summaries",
      ]}
    />
  );
}
