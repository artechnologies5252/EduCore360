import { redirect } from "next/navigation";
import { requireUserContext, hasAnyRole } from "@/lib/auth/require-user-context";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const money = (amount: number, currency = "NGN") => new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", maximumFractionDigits: 2 }).format(Number.isFinite(amount) ? amount : 0);
const dateTime = (value: string | null) => value ? new Date(value).toLocaleString("en-GB") : "—";

function Status({ value }: { value: string | null }) {
  const status = (value || "unknown").toLowerCase();
  const style = ["successful", "success", "completed", "verified"].includes(status) ? "bg-emerald-50 text-emerald-700" : ["pending", "processing"].includes(status) ? "bg-amber-50 text-amber-800" : ["failed", "cancelled", "refunded"].includes(status) ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-700";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${style}`}>{status.replaceAll("_", " ")}</span>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-line bg-white p-5 shadow-soft"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>;
}

export default async function BillingPage() {
  const context = await requireUserContext();
  if (!hasAnyRole(context, ["super_admin"])) redirect("/dashboard");

  // Server-only privileged reads occur only after the signed-in user's role is checked.
  const admin = createAdminClient();
  const [transactionsResult, subscriptionsResult, studentPaymentsResult] = await Promise.all([
    admin.from("platform_payment_transactions").select("id,payment_type,school_subscription_id,student_access_payment_id,payment_provider,transaction_reference,provider_transaction_id,amount,currency,transaction_status,verified_at,created_at").order("created_at", { ascending: false }).limit(250),
    admin.from("school_session_subscriptions").select("id,school_id,session_id,payment_model,status,amount_paid,currency,transaction_reference"),
    admin.from("student_session_access_payments").select("id,school_id,student_id,session_id,amount_due,amount_paid,currency,payment_status,payment_provider,transaction_reference,verified_at,access_granted_at"),
  ]);
  const failure = transactionsResult.error || subscriptionsResult.error || studentPaymentsResult.error;
  const transactions = transactionsResult.data ?? [];
  const subscriptions = subscriptionsResult.data ?? [];
  const studentPayments = studentPaymentsResult.data ?? [];
  const successful = transactions.filter((row) => ["successful", "success", "completed", "verified"].includes((row.transaction_status || "").toLowerCase()));
  const pending = transactions.filter((row) => ["pending", "processing"].includes((row.transaction_status || "").toLowerCase()));
  const failed = transactions.filter((row) => ["failed", "cancelled", "refunded"].includes((row.transaction_status || "").toLowerCase()));
  const successfulTotal = successful.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return <main className="space-y-6">
    <header><p className="text-sm font-medium text-brand">Platform administration</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Payments &amp; Billing</h1><p className="mt-2 max-w-3xl text-sm text-muted">Monitor school subscription and student access transactions, payment references and verification status. Subscription configuration remains in Subscription Plans.</p></header>
    {failure ? <section className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"><h2 className="font-semibold">Payment records could not be loaded</h2><p className="mt-1">{failure.message}</p><p className="mt-2">Confirm server-side service-role configuration and table access. No transaction status has been changed.</p></section> : <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Transactions loaded" value={String(transactions.length)} /><Metric label="Successful / verified" value={String(successful.length)} /><Metric label="Pending / processing" value={String(pending.length)} /><Metric label="Failed / refunded" value={String(failed.length)} /></section>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Recorded successful transactions</h2><p className="mt-1 text-xs text-muted">Sum of latest 250 records marked successful, completed or verified.</p></div><p className="text-xl font-semibold">{money(successfulTotal, "NGN")}</p></div></section>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h2 className="font-semibold">Platform transaction history</h2><p className="mt-1 text-xs text-muted">Latest 250 records. Monitoring only; no manual verification or status changes.</p></div><span className="text-sm text-muted">{transactions.length} records</span></div>
        {transactions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-canvas text-xs text-muted"><tr>{["Date", "Payment type", "Reference", "Provider", "Amount", "Status", "Verified"].map((heading) => <th key={heading} className="px-5 py-3 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-line">{transactions.map((row) => <tr key={row.id}><td className="whitespace-nowrap px-5 py-4">{dateTime(row.created_at)}</td><td className="px-5 py-4 capitalize">{(row.payment_type || "platform_payment").replaceAll("_", " ")}</td><td className="px-5 py-4"><span className="font-mono text-xs">{row.transaction_reference || "—"}</span>{row.provider_transaction_id ? <div className="mt-1 max-w-52 truncate text-xs text-muted">Provider: {row.provider_transaction_id}</div> : null}</td><td className="px-5 py-4 capitalize">{(row.payment_provider || "—").replaceAll("_", " ")}</td><td className="whitespace-nowrap px-5 py-4 font-medium">{money(Number(row.amount || 0), row.currency || "NGN")}</td><td className="px-5 py-4"><Status value={row.transaction_status} /></td><td className="whitespace-nowrap px-5 py-4">{dateTime(row.verified_at)}</td></tr>)}</tbody></table></div> : <p className="px-5 py-12 text-center text-sm text-muted">No platform payment transactions have been recorded yet.</p>}
      </section>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft"><h2 className="font-semibold">Underlying payment records</h2><p className="mt-1 text-xs text-muted">Records currently present in the source tables; these counts are not transaction counts.</p><div className="mt-4 grid gap-4 md:grid-cols-2"><div className="rounded-xl bg-canvas p-4"><p className="text-sm font-medium">School subscription records</p><p className="mt-2 text-2xl font-semibold">{subscriptions.length}</p></div><div className="rounded-xl bg-canvas p-4"><p className="text-sm font-medium">Student access payment records</p><p className="mt-2 text-2xl font-semibold">{studentPayments.length}</p></div></div></section>
      <p className="text-xs leading-5 text-muted">A status shown here is the status recorded in your database. This page does not independently verify payments with Flutterwave. Gateway verification, signed webhook processing, duplicate protection and reconciliation must be implemented and tested before online collections are enabled.</p>
    </>}
  </main>;
}
