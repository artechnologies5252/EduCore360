import AcademicsWorkspace from "@/components/academics/academics-workspace";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  const context = await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
    "teacher",
  ]);

  const canManage = context.roleNames.some((role) =>
    ["school_admin", "principal"].includes(role)
  );

  return (
    <AcademicsWorkspace
      schoolId={context.schoolId}
      canManage={canManage}
    />
  );
}
