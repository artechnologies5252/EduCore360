import { redirect } from "next/navigation";
import { requireUserContext, hasAnyRole } from "@/lib/auth/require-user-context";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
const one = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
const dateTime = (value: string) => new Date(value).toLocaleString("en-GB");

export default async function AuditLogsPage({ searchParams }: { searchParams: SearchParams }) {
  const context = await requireUserContext();
  const isSuperAdmin = hasAnyRole(context, ["super_admin"]);
  const isSchoolAdmin = hasAnyRole(context, ["school_admin"]);
  if (!isSuperAdmin && !isSchoolAdmin) redirect("/dashboard");

  const params = await searchParams;
  const action = (one(params.action) || "").trim().toLowerCase();
  const table = (one(params.table) || "").trim().slice(0, 80);
  const from = one(params.from) || "";
  const to = one(params.to) || "";
  const supabase = await createClient();
  let query = supabase.from("audit_logs")
    .select("id,school_id,user_id,action,table_name,record_id,created_at")
    .order("created_at", { ascending: false }).limit(300);

  // The database SELECT policy remains the security boundary. This additional
  // filter narrows school-admin results to their own school.
  if (!isSuperAdmin) {
    if (!context.schoolId) redirect("/dashboard");
    query = query.eq("school_id", context.schoolId);
  }
  if (action) query = query.eq("action", action);
  if (table) query = query.ilike("table_name", `%${table}%`);
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) query = query.lte("created_at", `${to}T23:59:59.999Z`);

  const { data, error } = await query;
  return <main className="space-y-6">
    <header><p className="text-sm font-medium text-brand">Governance &amp; security</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Audit Logs</h1><p className="mt-2 text-sm text-muted">Review recorded administrative, academic, account and financial record changes.</p></header>
    <form method="get" className="grid gap-3 rounded-2xl border border-line bg-white p-5 shadow-soft sm:grid-cols-2 xl:grid-cols-5">
      <label className="text-xs font-medium text-muted">Action<select name="action" defaultValue={action} className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink"><option value="">All actions</option><option value="insert">Insert</option><option value="update">Update</option><option value="delete">Delete</option></select></label>
      <label className="text-xs font-medium text-muted">Table / module<input name="table" defaultValue={table} placeholder="e.g. students" className="mt-1.5 w-full rounded-lg border border-line px-3 py-2.5 text-sm text-ink" /></label>
      <label className="text-xs font-medium text-muted">From date<input type="date" name="from" defaultValue={from} className="mt-1.5 w-full rounded-lg border border-line px-3 py-2.5 text-sm text-ink" /></label>
      <label className="text-xs font-medium text-muted">To date<input type="date" name="to" defaultValue={to} className="mt-1.5 w-full rounded-lg border border-line px-3 py-2.5 text-sm text-ink" /></label>
      <div className="flex items-end gap-2"><button className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white" type="submit">Filter logs</button><a className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium" href="/dashboard/audit-logs">Clear</a></div>
    </form>
    {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Audit records could not be loaded: {error.message}</div> : <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h2 className="font-semibold">Recorded activity</h2><p className="mt-1 text-xs text-muted">Latest {data?.length ?? 0} matching events (maximum 300).</p></div><span className="text-sm text-muted">{isSuperAdmin ? "Platform-wide view" : "Your school only"}</span></div>
      {data?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-canvas text-xs text-muted"><tr>{["Action","Module / table","Record ID","Actor profile ID","School ID","Date & time"].map((heading) => <th key={heading} className="px-5 py-3 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-line">{data.map((event) => <tr key={event.id}><td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize">{event.action}</span></td><td className="px-5 py-4">{event.table_name || "—"}</td><td className="px-5 py-4 font-mono text-xs">{event.record_id || "—"}</td><td className="px-5 py-4 font-mono text-xs">{event.user_id || "System / unavailable"}</td><td className="px-5 py-4 font-mono text-xs">{event.school_id || "Platform"}</td><td className="whitespace-nowrap px-5 py-4">{dateTime(event.created_at)}</td></tr>)}</tbody></table></div> : <p className="px-5 py-12 text-center text-sm text-muted">No matching audit events were found. Confirm that the audit-capture migration has been applied and that records exist.</p>}
    </section>}
    <p className="text-xs leading-5 text-muted">This screen displays audit metadata only. Access to the underlying records is enforced by the existing Supabase audit_logs SELECT policy. The audit trigger migration must be applied separately to capture future database changes.</p>
  </main>;
}
