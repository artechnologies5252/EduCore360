
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
    "teacher",
    "staff",
    "bursar",
    "student",
    "parent",
    "librarian",
  ]);

  return (
    <ModulePage
      title="Announcements"
      description="Publish school communications with audience-aware access."
      capabilities={[
        "Create announcements",
        "Choose target audience",
        "Publish and archive",
        "Announcement history",
      ]}
    />
  );
}
