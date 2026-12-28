
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
    "teacher",
  ]);

  return (
    <ModulePage
      title="Classes & Subjects"
      description="Configure academic sessions, terms, classes, arms and subjects."
      capabilities={[
        "Academic sessions and terms",
        "Classes and class arms",
        "Subject catalogue",
        "Class-subject mapping",
      ]}
    />
  );
}
