
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-school-workspace-role";

export default async function ResultsAdminPage() {
  await requireSchoolWorkspaceRole(["school_admin"]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-blue-600">
          EduCore360 · School Administration
        </p>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Results Administration
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Manage your school's examination results, assessment structures,
          grading policies and result publication settings.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Results Management
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          The School Admin results administration workspace is ready.
          Configuration and management capabilities will be added here
          incrementally.
        </p>
      </div>
    </div>
  );
}
