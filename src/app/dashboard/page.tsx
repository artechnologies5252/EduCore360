import { ArrowUpRight, BookOpen, GraduationCap, Users, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const metrics = [
  { label: "Total students", value: "—", note: "Connect school records", icon: GraduationCap },
  { label: "Teaching staff", value: "—", note: "Staff directory", icon: Users },
  { label: "Attendance today", value: "—", note: "Daily attendance", icon: BookOpen },
  { label: "Fees collected", value: "—", note: "Finance overview", icon: Wallet }
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("user_profiles").select("school_id").eq("id", user!.id).maybeSingle();

  return <div className="space-y-8">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-medium text-brand">School workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Overview</h1><p className="mt-2 text-sm text-muted">Welcome to EduCore360. Your school operations at a glance.</p></div>
      <div className="rounded-xl border border-line bg-white px-4 py-2 text-xs text-muted">School connection: {profile?.school_id ? "Profile linked" : "Awaiting school profile"}</div>
    </div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(item => { const Icon = item.icon; return <div key={item.label} className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between"><span className="text-sm text-muted">{item.label}</span><span className="rounded-xl bg-brand-soft p-2 text-brand"><Icon size={19}/></span></div>
        <p className="mt-5 text-3xl font-semibold">{item.value}</p><p className="mt-1 text-xs text-muted">{item.note}</p>
      </div>; })}
    </section>
    <section className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="rounded-2xl border border-line bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between"><div><h2 className="font-semibold">Getting started</h2><p className="mt-1 text-sm text-muted">Connect your school workspace and configure the essentials.</p></div><ArrowUpRight className="text-muted" size={20}/></div>
        <div className="mt-6 space-y-4">
          {["Confirm your school profile and administrator account","Create academic sessions, terms, classes and arms","Add staff, teachers, students and guardians","Configure subjects, grading scales and fee categories"].map((x,i)=><div key={x} className="flex items-start gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{i+1}</span><p className="pt-1 text-sm text-slate-700">{x}</p></div>)}
        </div>
      </div>
      <div className="rounded-2xl bg-brand-dark p-6 text-white shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-200">EduCore360</p>
        <h2 className="mt-4 text-2xl font-semibold">One platform. Every school workflow.</h2>
        <p className="mt-3 text-sm leading-6 text-emerald-50/80">The application foundation is ready for module-by-module integration with your Supabase database.</p>
        <div className="mt-7 rounded-xl border border-white/15 bg-white/10 p-4 text-sm">Security-first access: every data operation must pass Supabase authentication, grants and row-level security.</div>
      </div>
    </section>
  </div>;
}
