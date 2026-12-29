
import TeachersWorkspace from "@/components/teachers/teachers-workspace";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  const context = await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
  ]);

  const canManage = context.roleNames.some((role) =>
    ["school_admin", "principal"].includes(role)
  );

  return (
    <TeachersWorkspace
      schoolId={context.schoolId}
      canManage={canManage}
    />
  );
}
