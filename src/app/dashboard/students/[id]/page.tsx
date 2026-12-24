import StudentProfileWorkspace from "@/components/students/student-profile-workspace";
import { getUserContext } from "@/lib/auth/get-user-context";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, context] = await Promise.all([params, getUserContext()]);
  const roles = (context?.roleNames ?? []).map((role) => role.toLowerCase());
  const canManage = roles.some((role) => ["super_admin", "school_admin", "principal"].includes(role));
  return <StudentProfileWorkspace studentId={id} schoolId={context?.schoolId ?? null} canManage={canManage} />;
}
