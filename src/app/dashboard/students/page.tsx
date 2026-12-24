import StudentsWorkspace from "@/components/students/students-workspace";
import { getUserContext } from "@/lib/auth/get-user-context";

export default async function Page() {
  const context = await getUserContext();
  return <StudentsWorkspace schoolId={context?.schoolId ?? null} />;
}
