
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
    "staff",
  ]);

  return (
    <ModulePage
      title="Timetable"
      description="Plan class schedules, rooms, subjects and teacher periods."
      capabilities={[
        "Timetable entries",
        "Class and arm schedules",
        "Teacher schedules",
        "Classroom allocation",
      ]}
    />
  );
}
