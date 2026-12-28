
import StudentProfileWorkspace from "@/components/students/student-profile-workspace";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, context] = await Promise.all([
    params,
    requireSchoolWorkspaceRole([
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "staff",
    ]),
  ]);

  const canManage = context.roleNames.some((role) =>
    ["school_admin", "principal"].includes(role)
  );

  return (
    <StudentProfileWorkspace
      studentId={id}
      schoolId={context.schoolId}
      canManage={canManage}
    />
  );
}
