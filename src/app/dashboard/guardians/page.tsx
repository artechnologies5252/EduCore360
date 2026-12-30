
import ParentsWorkspace from "@/components/parents/parents-workspace";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  const context = await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
  ]);

  return (
    <ParentsWorkspace
      schoolId={context.schoolId}
      canManage={context.roleNames.includes("school_admin")}
    />
  );
}
