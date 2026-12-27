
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

export type StudentAccessRecord = {
  id: string;
  student_id: string;
  admission_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  student_status: string;
  school_id: string;
  school_name: string;
  session_id: string;
  session_name: string;
  subscription_id: string;
  amount_due: number;
  currency: string;
  payment_status:
    | "not_initiated"
    | "pending"
    | "processing"
    | "successful"
    | "failed"
    | "refunded";
  amount_paid: number;
  payment_provider: string | null;
  transaction_reference: string | null;
  verified_at: string | null;
  access_granted_at: string | null;
  payment_created_at: string | null;
};

export type StudentCashAuditRecord = {
  id: string;
  student_access_payment_id: string;
  school_id: string;
  school_name: string;
  student_id: string;
  student_name: string;
  admission_number: string;
  session_id: string;
  session_name: string;
  activated_by_profile_id: string;
  activated_by_name: string;
  amount: number;
  currency: string;
  cash_receipt_reference: string | null;
  reason: string | null;
  activated_at: string;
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
  const sessionMap = new Map(
    sessions.map((session) => [session.id, session.name])
  );
  const planMap = new Map(plans.map((plan) => [plan.id, plan.plan_name]));

  const subscriptions: SubscriptionRecord[] = (
    subscriptionsResult.data ?? []
  ).map((item) => ({
    ...item,
    school_name: schoolMap.get(item.school_id) ?? "Unknown school",
    session_name: sessionMap.get(item.session_id) ?? "Unknown session",
    plan_name: planMap.get(item.plan_id) ?? "Unknown plan",
  })) as SubscriptionRecord[];

  // Only approved or active Student-Paid subscriptions qualify
  // for the student access payment directory.
  const eligibleSubscriptions = subscriptions.filter(
    (subscription) =>
      subscription.payment_model === "student_paid" &&
      ["approved", "active"].includes(subscription.status)
  );

  const schoolIds = [
    ...new Set(eligibleSubscriptions.map((item) => item.school_id)),
  ];

  const sessionIds = [
    ...new Set(eligibleSubscriptions.map((item) => item.session_id)),
  ];

  let studentAccessRecords: StudentAccessRecord[] = [];
  let cashPaymentAudits: StudentCashAuditRecord[] = [];

  if (schoolIds.length > 0 && sessionIds.length > 0) {
    const [studentsResult, paymentsResult] = await Promise.all([
      admin
        .from("students")
        .select(
          "id, school_id, admission_number, first_name, middle_name, last_name, status"
        )
        .in("school_id", schoolIds)
        .order("last_name", { ascending: true }),

      admin
        .from("student_session_access_payments")
        .select(
          "id, school_id, student_id, session_id, amount_due, amount_paid, currency, payment_status, payment_provider, transaction_reference, verified_at, access_granted_at, created_at"
        )
        .in("school_id", schoolIds)
        .in("session_id", sessionIds),
    ]);

    if (studentsResult.error || paymentsResult.error) {
      console.error("Student access payment data error:", {
        students: studentsResult.error,
        payments: paymentsResult.error,
      });

      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Student access payment information could not be loaded. Please
          refresh the page or contact the platform administrator.
        </div>
      );
    }

    const students = studentsResult.data ?? [];
    const payments = paymentsResult.data ?? [];

    const paymentMap = new Map(
      payments.map((payment) => [
        `${payment.student_id}:${payment.session_id}`,
        payment,
      ])
    );

    // Create a directory entry for every student in every eligible
    // Student-Paid school session, even when no payment exists yet.
    studentAccessRecords = eligibleSubscriptions.flatMap((subscription) => {
      return students
        .filter((student) => student.school_id === subscription.school_id)
        .map((student) => {
          const payment = paymentMap.get(
            `${student.id}:${subscription.session_id}`
          );

          return {
            id: `${student.id}:${subscription.session_id}`,
            student_id: student.id,
            admission_number: student.admission_number,
            first_name: student.first_name,
            middle_name: student.middle_name,
            last_name: student.last_name,
            student_status: student.status,
            school_id: subscription.school_id,
            school_name: subscription.school_name,
            session_id: subscription.session_id,
            session_name: subscription.session_name,
            subscription_id: subscription.id,
            amount_due: Number(
              payment?.amount_due ?? subscription.agreed_student_amount ?? 0
            ),
            currency: payment?.currency ?? subscription.currency,
            payment_status: payment?.payment_status ?? "not_initiated",
            amount_paid: Number(payment?.amount_paid ?? 0),
            payment_provider: payment?.payment_provider ?? null,
            transaction_reference: payment?.transaction_reference ?? null,
            verified_at: payment?.verified_at ?? null,
            access_granted_at: payment?.access_granted_at ?? null,
            payment_created_at: payment?.created_at ?? null,
          };
        });
    });

    const paymentIds = payments.map((payment) => payment.id);

    if (paymentIds.length > 0) {
      const { data: auditRows, error: auditError } = await admin
        .from("student_cash_payment_audit")
        .select(
          "id, student_access_payment_id, school_id, student_id, session_id, activated_by_profile_id, amount, currency, cash_receipt_reference, reason, activated_at"
        )
        .in("student_access_payment_id", paymentIds)
        .order("activated_at", { ascending: false });

      if (auditError) {
        console.error("Cash payment audit loading error:", auditError);

        return (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Cash payment audit history could not be loaded. Please refresh the
            page or contact the platform administrator.
          </div>
        );
      }

      const profileIds = [
        ...new Set((auditRows ?? []).map((row) => row.activated_by_profile_id)),
      ];

      const { data: profiles, error: profilesError } =
        profileIds.length > 0
          ? await admin
              .from("user_profiles")
              .select("id, first_name, middle_name, last_name")
              .in("id", profileIds)
          : { data: [], error: null };

      if (profilesError) {
        console.error("Cash audit administrator lookup error:", profilesError);

        return (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Cash payment audit administrator details could not be loaded.
            Please refresh the page.
          </div>
        );
      }

      const profileMap = new Map(
        (profiles ?? []).map((profile) => [
          profile.id,
          [profile.first_name, profile.middle_name, profile.last_name]
            .filter(Boolean)
            .join(" "),
        ])
      );

      const studentMap = new Map(
        students.map((student) => [student.id, student])
      );

      cashPaymentAudits = (auditRows ?? []).map((row) => {
        const student = studentMap.get(row.student_id);

        return {
          id: row.id,
          student_access_payment_id: row.student_access_payment_id,
          school_id: row.school_id,
          school_name: schoolMap.get(row.school_id) ?? "Unknown school",
          student_id: row.student_id,
          student_name: student
            ? [student.first_name, student.middle_name, student.last_name]
                .filter(Boolean)
                .join(" ")
            : "Unknown student",
          admission_number: student?.admission_number ?? "Unavailable",
          session_id: row.session_id,
          session_name: sessionMap.get(row.session_id) ?? "Unknown session",
          activated_by_profile_id: row.activated_by_profile_id,
          activated_by_name:
            profileMap.get(row.activated_by_profile_id) ??
            "Unknown administrator",
          amount: Number(row.amount),
          currency: row.currency,
          cash_receipt_reference: row.cash_receipt_reference,
          reason: row.reason,
          activated_at: row.activated_at,
        };
      });
    }
  }

  return (
    <SubscriptionsClient
      plans={plans}
      schools={schools}
      sessions={sessions}
      subscriptions={subscriptions}
      studentAccessRecords={studentAccessRecords}
      cashPaymentAudits={cashPaymentAudits}
    />
  );
}
