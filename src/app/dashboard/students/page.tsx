import StudentsWorkspace from "@/components/students/students-workspace";
import { getUserContext } from "@/lib/auth/get-user-context";

export default async function Page() {
  const context = await getUserContext();
  const roles = (context?.roleNames ?? []).map((role) => role.toLowerCase());
  const canManage = roles.some((role) => ["super_admin", "school_admin", "principal"].includes(role));
  return <StudentsWorkspace schoolId={context?.schoolId ?? null} canManage={canManage} />;
}
