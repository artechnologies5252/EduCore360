import { redirect } from "next/navigation";
import { getUserContext } from "@/lib/auth/get-user-context";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const context = await getUserContext();

  if (!context) redirect("/login");

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <div>
        <p className="text-sm font-medium text-blue-700">Account</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">My account</h1>
        <p className="mt-2 text-sm text-slate-500">
          Your signed-in identity and EduCore360 access assignment.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Authentication</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
            <dd className="mt-1 break-all text-sm text-slate-900">{context.email ?? "No email available"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">User ID</dt>
            <dd className="mt-1 break-all font-mono text-xs text-slate-700">{context.userId}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">School assignment</dt>
            <dd className="mt-1 break-all font-mono text-xs text-slate-700">
              {context.schoolId ?? "No school assigned"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Assigned roles</h2>
        {context.roleNames.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {context.roleNames.map((role) => (
              <span key={role} className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium capitalize text-blue-800">
                {role.replaceAll("_", " ")}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            No application role is assigned yet. Ask your authorized school administrator to complete your access setup.
          </p>
        )}
      </section>

      <p className="text-xs leading-5 text-slate-500">
        This page is read-only. Access to school records remains enforced by Supabase Row Level Security policies.
      </p>
    </main>
  );
}
