import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import SubscriptionsClient from "./subscriptions-client";

export type PlanRecord = {
  id: string;
  plan_code: string;
  plan_name: string;
  description: string | null;
  plan_type: "free_trial" | "school_paid" | "student_paid";
  is_active: boolean;
  created_at: string;
};

export type SchoolOption = {
  id: string;
  name: string;
  status: string;
};

export type SessionOption = {
  id: string;
  school_id: string;
  name: string;
  status: string;
};

export type SubscriptionRecord = {
  id: string;
  school_id: string;
  session_id: string;
  plan_id: string;
  payment_model: "free_trial" | "school_paid" | "student_paid";
  status:
    | "pending"
    | "approved"
    | "active"
    | "expired"
    | "suspended"
    | "cancelled";
  agreed_school_amount: number | null;
  agreed_student_amount: number | null;
  currency: string;
  trial_start_date: string | null;
  trial_end_date: string | null;
  payment_status:
    | "not_required"
    | "pending"
    | "processing"
    | "successful"
    | "failed"
    | "refunded";
  amount_paid: number;
  paid_at: string | null;
  verified_at: string | null;
  approved_at: string | null;
  created_at: string;
  school_name: string;
  session_name: string;
  plan_name: string;
};

export default async function SubscriptionsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: isSuperAdmin, error: roleError } =
    await supabase.rpc("is_super_admin");

  if (roleError || !isSuperAdmin) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  const [
    plansResult,
    schoolsResult,
    sessionsResult,
    subscriptionsResult,
  ] = await Promise.all([
    admin
      .from("subscription_plans")
      .select(
        "id, plan_code, plan_name, description, plan_type, is_active, created_at"
      )
      .order("created_at", { ascending: true }),

    admin
      .from("schools")
      .select("id, name, status")
      .order("name", { ascending: true }),

    admin
      .from("academic_sessions")
      .select("id, school_id, name, status")
      .order("created_at", { ascending: false }),

    admin
      .from("school_session_subscriptions")
      .select(
        "id, school_id, session_id, plan_id, payment_model, status, agreed_school_amount, agreed_student_amount, currency, trial_start_date, trial_end_date, payment_status, amount_paid, paid_at, verified_at, approved_at, created_at"
      )
      .order("created_at", { ascending: false }),
  ]);

  if (
    plansResult.error ||
    schoolsResult.error ||
    sessionsResult.error ||
    subscriptionsResult.error
  ) {
    console.error("Subscription page data error:", {
      plans: plansResult.error,
      schools: schoolsResult.error,
      sessions: sessionsResult.error,
      subscriptions: subscriptionsResult.error,
    });

    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Subscription information could not be loaded. Please refresh the page
        or contact the platform administrator.
      </div>
    );
  }

  const plans = (plansResult.data ?? []) as PlanRecord[];
  const schools = (schoolsResult.data ?? []) as SchoolOption[];
  const sessions = (sessionsResult.data ?? []) as SessionOption[];

  const schoolMap = new Map(schools.map((school) => [school.id, school.name]));
  const sessionMap = new Map(sessions.map((session) => [session.id, session.name]));
  const planMap = new Map(plans.map((plan) => [plan.id, plan.plan_name]));

  const subscriptions: SubscriptionRecord[] = (
    subscriptionsResult.data ?? []
  ).map((item) => ({
    ...item,
    school_name: schoolMap.get(item.school_id) ?? "Unknown school",
    session_name: sessionMap.get(item.session_id) ?? "Unknown session",
    plan_name: planMap.get(item.plan_id) ?? "Unknown plan",
  })) as SubscriptionRecord[];

  return (
    <SubscriptionsClient
      plans={plans}
      schools={schools}
      sessions={sessions}
      subscriptions={subscriptions}
    />
  );
}
