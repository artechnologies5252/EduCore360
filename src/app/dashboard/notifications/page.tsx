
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
      title="Notifications"
      description="View personal notifications and manage read status."
      capabilities={[
        "Personal notification inbox",
        "Mark as read",
        "Notification references",
        "Read status",
      ]}
    />
  );
}
