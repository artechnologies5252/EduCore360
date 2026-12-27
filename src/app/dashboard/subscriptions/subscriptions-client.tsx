
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  CreditCard,
  School,
  Search,
  Plus,
  CheckCircle2,
  Clock3,
  AlertCircle,
  X,
  Loader2,
  Pencil,
  GraduationCap,
  CalendarDays,
  Banknote,
  ReceiptText,
  History,
  UserRound,
} from "lucide-react";

import {
  activateStudentCashPayment,
  changeSchoolSubscriptionStatus,
  createSchoolSubscription,
  updateSubscriptionPlan,
  type SubscriptionActionResult,
} from "./actions";

import type {
  PlanRecord,
  SchoolOption,
  SessionOption,
  SubscriptionRecord,
  StudentAccessRecord,
  StudentCashAuditRecord,
} from "./page";

type Props = {
  plans: PlanRecord[];
  schools: SchoolOption[];
  sessions: SessionOption[];
  subscriptions: SubscriptionRecord[];
  studentAccessRecords: StudentAccessRecord[];
  cashPaymentAudits: StudentCashAuditRecord[];
};

type SubscriptionDates = {
  trial_start_date?: string | null;
  trial_end_date?: string | null;
};

const modelLabels: Record<string, string> = {
  free_trial: "Free Trial",
  school_paid: "School-Paid",
  student_paid: "Student-Paid",
};

const statusStyles: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  scheduled: "bg-violet-50 text-violet-700 border-violet-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  expired: "bg-slate-100 text-slate-600 border-slate-200",
  suspended: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

const paymentStyles: Record<string, string> = {
  not_required: "text-slate-500",
  not_initiated: "text-slate-500",
  pending: "text-amber-700",
  processing: "text-blue-700",
  successful: "text-emerald-700",
  failed: "text-red-700",
  refunded: "text-slate-500",
};

const studentPaymentBadge: Record<string, string> = {
  not_initiated: "bg-slate-100 text-slate-600",
  pending: "bg-amber-50 text-amber-700",
  processing: "bg-blue-50 text-blue-700",
  successful: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  refunded: "bg-slate-100 text-slate-600",
};

const validPaymentModels = [
  "free_trial",
  "school_paid",
  "student_paid",
] as const;

function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLagosToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}

function getSubscriptionDates(
  subscription: SubscriptionRecord
): SubscriptionDates {
  return subscription as SubscriptionRecord & SubscriptionDates;
}

function isScheduledTrial(subscription: SubscriptionRecord) {
  const dates = getSubscriptionDates(subscription);

  return (
    subscription.payment_model === "free_trial" &&
    subscription.status === "approved" &&
    !!dates.trial_start_date &&
    dates.trial_start_date.slice(0, 10) > getLagosToday()
  );
}

function getDisplayStatus(subscription: SubscriptionRecord) {
  return isScheduledTrial(subscription)
    ? "scheduled"
    : subscription.status;
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  );
}

function getStudentName(student: StudentAccessRecord) {
  return [
    student.first_name,
    student.middle_name,
    student.last_name,
  ]
    .filter(Boolean)
    .join(" ");
}

export default function SubscriptionsClient({
  plans,
  schools,
  sessions,
  subscriptions,
  studentAccessRecords,
  cashPaymentAudits,
}: Props) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "plans" | "subscriptions" | "student-payments"
  >("subscriptions");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modelFilter, setModelFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState("");
  const [selectedSession, setSelectedSession] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const [message, setMessage] =
    useState<SubscriptionActionResult | null>(null);

  const [editingPlan, setEditingPlan] = useState<PlanRecord | null>(null);
  const [planDescription, setPlanDescription] = useState("");

  const [trialStart, setTrialStart] = useState("");
  const [trialEnd, setTrialEnd] = useState("");

  // Student access payment directory state.
  const [studentSearch, setStudentSearch] = useState("");
  const [studentSchoolFilter, setStudentSchoolFilter] = useState("all");
  const [studentSessionFilter, setStudentSessionFilter] = useState("all");
  const [studentPaymentFilter, setStudentPaymentFilter] = useState("all");

  const [cashStudent, setCashStudent] =
    useState<StudentAccessRecord | null>(null);

  const [cashSubmitting, setCashSubmitting] = useState(false);
  const [cashMessage, setCashMessage] =
    useState<SubscriptionActionResult | null>(null);

  const selectedPlanRecord = plans.find(
    (plan) => plan.id === selectedPlan
  );

  const selectedModel = selectedPlanRecord?.plan_type ?? "";

  const validSelectedModel = validPaymentModels.includes(
    selectedModel as (typeof validPaymentModels)[number]
  );

  const availableSessions = sessions.filter(
    (session) => session.school_id === selectedSchool
  );

  const filteredSubscriptions = useMemo(() => {
    const term = search.trim().toLowerCase();

    return subscriptions.filter((subscription) => {
      const displayStatus = getDisplayStatus(subscription);

      const matchesSearch =
        !term ||
        [
          subscription.school_name,
          subscription.session_name,
          subscription.plan_name,
          subscription.payment_model,
          displayStatus,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

      const matchesStatus =
        statusFilter === "all" ||
        displayStatus === statusFilter;

      const matchesModel =
        modelFilter === "all" ||
        subscription.payment_model === modelFilter;

      return matchesSearch && matchesStatus && matchesModel;
    });
  }, [subscriptions, search, statusFilter, modelFilter]);

  const filteredStudentPayments = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();

    return studentAccessRecords.filter((student) => {
      const matchesSearch =
        !term ||
        [
          getStudentName(student),
          student.admission_number,
          student.school_name,
          student.session_name,
          student.payment_provider ?? "",
          student.transaction_reference ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

      const matchesSchool =
        studentSchoolFilter === "all" ||
        student.school_id === studentSchoolFilter;

      const matchesSession =
        studentSessionFilter === "all" ||
        student.session_id === studentSessionFilter;

      const matchesPayment =
        studentPaymentFilter === "all" ||
        student.payment_status === studentPaymentFilter;

      return (
        matchesSearch &&
        matchesSchool &&
        matchesSession &&
        matchesPayment
      );
    });
  }, [
    studentAccessRecords,
    studentSearch,
    studentSchoolFilter,
    studentSessionFilter,
    studentPaymentFilter,
  ]);

  const activeCount = subscriptions.filter(
    (item) => item.status === "active"
  ).length;

  const pendingCount = subscriptions.filter(
    (item) => item.status === "pending"
  ).length;

  const scheduledCount = subscriptions.filter(
    (item) => isScheduledTrial(item)
  ).length;

  const approvedCount = subscriptions.filter(
    (item) =>
      item.status === "approved" && !isScheduledTrial(item)
  ).length;

  const schoolPaidCount = subscriptions.filter(
    (item) => item.payment_model === "school_paid"
  ).length;

  const studentPaymentCounts = {
    total: studentAccessRecords.length,
    successful: studentAccessRecords.filter(
      (item) => item.payment_status === "successful"
    ).length,
    unpaid: studentAccessRecords.filter(
      (item) =>
        item.payment_status === "not_initiated" ||
        item.payment_status === "failed" ||
        item.payment_status === "refunded"
    ).length,
    pending: studentAccessRecords.filter(
      (item) =>
        item.payment_status === "pending" ||
        item.payment_status === "processing"
    ).length,
  };

  const studentPaymentSchools = Array.from(
    new Map(
      studentAccessRecords.map((item) => [
        item.school_id,
        { id: item.school_id, name: item.school_name },
      ])
    ).values()
  );

  const studentPaymentSessions = Array.from(
    new Map(
      studentAccessRecords
        .filter(
          (item) =>
            studentSchoolFilter === "all" ||
            item.school_id === studentSchoolFilter
        )
        .map((item) => [
          item.session_id,
          { id: item.session_id, name: item.session_name },
        ])
    ).values()
  );

  const visibleAudits = cashPaymentAudits.filter((audit) => {
    const matchesSchool =
      studentSchoolFilter === "all" ||
      audit.school_id === studentSchoolFilter;

    const matchesSession =
      studentSessionFilter === "all" ||
      audit.session_id === studentSessionFilter;

    return matchesSchool && matchesSession;
  });

  function resetCreateForm() {
    setSelectedSchool("");
    setSelectedSession("");
    setSelectedPlan("");
    setTrialStart("");
    setTrialEnd("");
  }

  function closeCreateForm() {
    if (submitting) return;

    setShowCreate(false);
    setMessage(null);
    resetCreateForm();
  }

  async function handleCreateSubscription(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    if (!validSelectedModel) {
      setMessage({
        success: false,
        message: "Please select a valid subscription plan.",
      });
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);

    formData.set("payment_model", selectedModel);

    setSubmitting(true);
    setMessage(null);

    try {
      const result = await createSchoolSubscription(formData);

      setMessage(result);

      if (result.success) {
        resetCreateForm();
        setShowCreate(false);
        router.refresh();
      }
    } catch (error) {
      console.error("Subscription form submission failed:", error);

      setMessage({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to create the subscription. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePlanUpdate(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!editingPlan || submitting) return;

    setSubmitting(true);
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const description = String(formData.get("description") ?? "");
    const isActive = formData.get("is_active") === "on";

    try {
      const result = await updateSubscriptionPlan(
        editingPlan.id,
        description,
        isActive
      );

      setMessage(result);

      if (result.success) {
        setEditingPlan(null);
        router.refresh();
      }
    } catch (error) {
      console.error("Plan update failed:", error);

      setMessage({
        success: false,
        message: "Unable to update this plan. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubscriptionAction(
    subscription: SubscriptionRecord,
    action: "approve" | "activate" | "suspend" | "cancel"
  ) {
    const confirmed = window.confirm(
      `Are you sure you want to ${action} the subscription for ${subscription.school_name} (${subscription.session_name})?`
    );

    if (!confirmed) return;

    setWorkingId(subscription.id);
    setMessage(null);

    try {
      const result = await changeSchoolSubscriptionStatus(
        subscription.id,
        action
      );

      setMessage(result);

      if (result.success) {
        router.refresh();
      }
    } catch (error) {
      console.error("Subscription status action failed:", error);

      setMessage({
        success: false,
        message: "The subscription action could not be completed.",
      });
    } finally {
      setWorkingId(null);
    }
  }

  async function handleCashActivation(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!cashStudent || cashSubmitting) return;

    const confirmed = window.confirm(
      `Confirm that ${getStudentName(cashStudent)} (${cashStudent.admission_number}) has paid ${formatMoney(cashStudent.amount_due)} in cash for ${cashStudent.session_name}?`
    );

    if (!confirmed) return;

    const formData = new FormData(event.currentTarget);

    // The fee comes from the server-loaded agreed subscription amount.
    // The database function independently verifies the exact amount.
    formData.set("school_id", cashStudent.school_id);
    formData.set("student_id", cashStudent.student_id);
    formData.set("session_id", cashStudent.session_id);
    formData.set("amount", String(cashStudent.amount_due));

    setCashSubmitting(true);
    setCashMessage(null);

    try {
      const result = await activateStudentCashPayment(formData);

      setCashMessage(result);

      if (result.success) {
        setCashStudent(null);
        router.refresh();
      }
    } catch (error) {
      console.error("Cash payment activation failed:", error);

      setCashMessage({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Cash payment activation could not be completed.",
      });
    } finally {
      setCashSubmitting(false);
    }
  }

  function openPlanEditor(plan: PlanRecord) {
    setEditingPlan(plan);
    setPlanDescription(plan.description ?? "");
    setMessage(null);
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-emerald-700">
            <ShieldCheck size={17} />
            Platform Administration
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Subscription Plans
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Configure school subscriptions, student access plans, pricing and
            subscription approvals.
          </p>
        </div>

        {activeTab !== "student-payments" && (
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              resetCreateForm();
              setShowCreate(true);
            }}
            disabled={
              schools.length === 0 ||
              plans.filter((plan) => plan.is_active).length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Configure Subscription
          </button>
        )}
      </div>

      {message && !showCreate && !editingPlan && (
        <Feedback message={message} />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <SummaryCard
          title="Total Subscriptions"
          value={subscriptions.length}
          icon={<CreditCard size={20} />}
        />
        <SummaryCard
          title="Active"
          value={activeCount}
          icon={<CheckCircle2 size={20} />}
        />
        <SummaryCard
          title="Pending Approval"
          value={pendingCount}
          icon={<Clock3 size={20} />}
        />
        <SummaryCard
          title="Scheduled"
          value={scheduledCount}
          icon={<CalendarDays size={20} />}
        />
        <SummaryCard
          title="Approved"
          value={approvedCount}
          icon={<ShieldCheck size={20} />}
        />
        <SummaryCard
          title="School-Paid"
          value={schoolPaidCount}
          icon={<School size={20} />}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <TabButton
          active={activeTab === "subscriptions"}
          onClick={() => setActiveTab("subscriptions")}
        >
          School Subscriptions
        </TabButton>

        <TabButton
          active={activeTab === "plans"}
          onClick={() => setActiveTab("plans")}
        >
          Plan Catalogue ({plans.length})
        </TabButton>

        <TabButton
          active={activeTab === "student-payments"}
          onClick={() => setActiveTab("student-payments")}
        >
          Student Access Payments ({studentAccessRecords.length})
        </TabButton>
      </div>

      {activeTab === "subscriptions" && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                School Subscription Directory
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage the subscription model assigned to each school and
                academic session.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search school or session..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 sm:w-64"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="scheduled">Scheduled</option>
                <option value="approved">Approved</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select
                value={modelFilter}
                onChange={(event) => setModelFilter(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
              >
                <option value="all">All models</option>
                <option value="free_trial">Free Trial</option>
                <option value="school_paid">School-Paid</option>
                <option value="student_paid">Student-Paid</option>
              </select>
            </div>
          </div>

          {filteredSubscriptions.length === 0 ? (
            <EmptyState
              icon={<CreditCard size={25} />}
              title="No subscriptions found"
              description={
                subscriptions.length === 0
                  ? "Configure a subscription for a school and academic session to get started."
                  : "Try changing your search or filter."
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">School / Session</th>
                    <th className="px-5 py-4 font-semibold">Plan</th>
                    <th className="px-5 py-4 font-semibold">Agreed Amount</th>
                    <th className="px-5 py-4 font-semibold">Payment</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Created</th>
                    <th className="px-5 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredSubscriptions.map((subscription) => {
                    const dates = getSubscriptionDates(subscription);
                    const displayStatus =
                      getDisplayStatus(subscription);
                    const scheduled =
                      displayStatus === "scheduled";

                    return (
                      <tr
                        key={subscription.id}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {subscription.school_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {subscription.session_name}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {subscription.plan_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {modelLabels[subscription.payment_model] ??
                              formatLabel(subscription.payment_model)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          {subscription.payment_model === "school_paid" ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                {formatMoney(subscription.agreed_school_amount)}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                School subscription
                              </p>
                            </div>
                          ) : subscription.payment_model === "student_paid" ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                {formatMoney(subscription.agreed_student_amount)}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Per student / session
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-500">No charge</span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`text-xs font-semibold ${
                              paymentStyles[subscription.payment_status] ??
                              "text-slate-500"
                            }`}
                          >
                            {formatLabel(subscription.payment_status)}
                          </span>
                          {subscription.payment_model === "school_paid" && (
                            <p className="mt-1 text-xs text-slate-500">
                              Paid: {formatMoney(subscription.amount_paid)}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${
                              statusStyles[displayStatus] ??
                              "border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            {formatLabel(displayStatus)}
                          </span>

                          {subscription.payment_model === "free_trial" &&
                            dates.trial_start_date && (
                              <div className="mt-2 space-y-1 text-xs text-slate-500">
                                <p>
                                  {scheduled
                                    ? "Starts: "
                                    : "Trial starts: "}
                                  {formatDate(dates.trial_start_date)}
                                </p>
                                {dates.trial_end_date && (
                                  <p>
                                    Ends: {formatDate(dates.trial_end_date)}
                                  </p>
                                )}
                              </div>
                            )}

                          {scheduled && (
                            <p className="mt-2 text-xs font-medium text-violet-700">
                              Awaiting scheduled start date
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          {formatDate(subscription.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {workingId === subscription.id ? (
                              <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                                <Loader2 size={15} className="animate-spin" />
                                Processing
                              </span>
                            ) : (
                              <>
                                {subscription.status === "pending" && (
                                  <ActionButton
                                    label="Approve"
                                    color="emerald"
                                    onClick={() =>
                                      handleSubscriptionAction(
                                        subscription,
                                        "approve"
                                      )
                                    }
                                  />
                                )}

                                {["approved", "suspended"].includes(
                                  subscription.status
                                ) &&
                                  !scheduled && (
                                    <ActionButton
                                      label="Activate"
                                      color="blue"
                                      onClick={() =>
                                        handleSubscriptionAction(
                                          subscription,
                                          "activate"
                                        )
                                      }
                                    />
                                  )}

                                {["approved", "active"].includes(
                                  subscription.status
                                ) && (
                                  <ActionButton
                                    label="Suspend"
                                    color="amber"
                                    onClick={() =>
                                      handleSubscriptionAction(
                                        subscription,
                                        "suspend"
                                      )
                                    }
                                  />
                                )}

                                {!["cancelled", "expired"].includes(
                                  subscription.status
                                ) && (
                                  <ActionButton
                                    label="Cancel"
                                    color="red"
                                    onClick={() =>
                                      handleSubscriptionAction(
                                        subscription,
                                        "cancel"
                                      )
                                    }
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
            Showing {filteredSubscriptions.length} of {subscriptions.length} subscriptions
          </div>
        </section>
      )}

      {activeTab === "plans" && (
        <section className="space-y-5">
          <div>
            <h2 className="font-bold text-slate-900">
              Available Subscription Plans
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              These are the platform's subscription models. Negotiated prices
              are configured separately for each school and session.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    {plan.plan_type === "free_trial" ? (
                      <Clock3 size={23} />
                    ) : plan.plan_type === "school_paid" ? (
                      <School size={23} />
                    ) : (
                      <GraduationCap size={23} />
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      plan.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {plan.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  {plan.plan_name}
                </h3>

                <p className="mt-2 min-h-16 text-sm leading-6 text-slate-500">
                  {plan.description || "No description has been added yet."}
                </p>

                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Plan type
                  </p>
                  <p className="mt-1 font-semibold text-slate-800">
                    {modelLabels[plan.plan_type] ??
                      formatLabel(plan.plan_type)}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Code: {plan.plan_code}
                  </p>
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-5">
                  <span className="text-xs text-slate-400">
                    Configurable per school/session
                  </span>
                  <button
                    type="button"
                    onClick={() => openPlanEditor(plan)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "student-payments" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <GraduationCap className="text-emerald-700" size={21} />
                  <h2 className="font-bold text-slate-900">
                    Student Access Payments
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Monitor student payments for approved Student-Paid academic
                  sessions. Each verified payment covers the complete session.
                </p>
              </div>

              <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                <ShieldCheck size={15} />
                Super Admin Management
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MiniSummary
                label="Students Listed"
                value={studentPaymentCounts.total}
                icon={<UserRound size={18} />}
              />
              <MiniSummary
                label="Payment Successful"
                value={studentPaymentCounts.successful}
                icon={<CheckCircle2 size={18} />}
              />
              <MiniSummary
                label="Unpaid / Not Completed"
                value={studentPaymentCounts.unpaid}
                icon={<AlertCircle size={18} />}
              />
              <MiniSummary
                label="Pending / Processing"
                value={studentPaymentCounts.pending}
                icon={<Clock3 size={18} />}
              />
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="space-y-4 border-b border-slate-100 p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Student Payment Directory
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Students in approved or active Student-Paid subscriptions are
                  listed here, even if they have not initiated payment.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div className="relative md:col-span-2 xl:col-span-1">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={studentSearch}
                    onChange={(event) =>
                      setStudentSearch(event.target.value)
                    }
                    placeholder="Search name or admission no."
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
                  />
                </div>

                <select
                  value={studentSchoolFilter}
                  onChange={(event) => {
                    setStudentSchoolFilter(event.target.value);
                    setStudentSessionFilter("all");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="all">All schools</option>
                  {studentPaymentSchools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}
                    </option>
                  ))}
                </select>

                <select
                  value={studentSessionFilter}
                  onChange={(event) =>
                    setStudentSessionFilter(event.target.value)
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="all">All academic sessions</option>
                  {studentPaymentSessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.name}
                    </option>
                  ))}
                </select>

                <select
                  value={studentPaymentFilter}
                  onChange={(event) =>
                    setStudentPaymentFilter(event.target.value)
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="all">All payment statuses</option>
                  <option value="not_initiated">Not Initiated</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="successful">Successful</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>

            {filteredStudentPayments.length === 0 ? (
              <EmptyState
                icon={<GraduationCap size={25} />}
                title="No student payment records found"
                description={
                  studentAccessRecords.length === 0
                    ? "There are currently no approved or active Student-Paid subscriptions with student records."
                    : "Try changing your search or filters."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1250px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Student</th>
                      <th className="px-5 py-4 font-semibold">School / Session</th>
                      <th className="px-5 py-4 font-semibold">Amount Due</th>
                      <th className="px-5 py-4 font-semibold">Amount Paid</th>
                      <th className="px-5 py-4 font-semibold">Payment Status</th>
                      <th className="px-5 py-4 font-semibold">Payment Method</th>
                      <th className="px-5 py-4 font-semibold">Verification</th>
                      <th className="px-5 py-4 font-semibold">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredStudentPayments.map((student) => {
                      const canActivateCash =
                        student.payment_status !== "successful" &&
                        student.student_status === "active" &&
                        student.amount_due > 0;

                      return (
                        <tr
                          key={student.id}
                          className="align-top hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {getStudentName(student)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {student.admission_number}
                            </p>
                            {student.student_status !== "active" && (
                              <p className="mt-1 text-xs font-medium text-amber-700">
                                Student record: {formatLabel(student.student_status)}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-800">
                              {student.school_name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {student.session_name}
                            </p>
                          </td>

                          <td className="px-5 py-4 font-semibold text-slate-800">
                            {formatMoney(student.amount_due)}
                          </td>

                          <td className="px-5 py-4 font-semibold text-slate-800">
                            {formatMoney(student.amount_paid)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                studentPaymentBadge[student.payment_status] ??
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {formatLabel(student.payment_status)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-700">
                              {student.payment_provider
                                ? formatLabel(student.payment_provider)
                                : "—"}
                            </p>
                            {student.transaction_reference && (
                              <p className="mt-1 max-w-48 break-all text-xs text-slate-500">
                                Ref: {student.transaction_reference}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {student.verified_at ? (
                              <div>
                                <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2 size={14} />
                                  Verified
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDateTime(student.verified_at)}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Not verified
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {student.payment_status === "successful" ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 size={15} />
                                Access granted
                              </span>
                            ) : canActivateCash ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCashMessage(null);
                                  setCashStudent(student);
                                }}
                                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                              >
                                <Banknote size={15} />
                                Record Cash
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Not eligible
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              Showing {filteredStudentPayments.length} of{" "}
              {studentAccessRecords.length} student records.
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 p-5">
              <History size={20} className="text-emerald-700" />
              <div>
                <h3 className="font-bold text-slate-900">
                  Cash Payment Audit History
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Recorded cash activations, responsible administrators,
                  receipt references and reasons.
                </p>
              </div>
            </div>

            {visibleAudits.length === 0 ? (
              <EmptyState
                icon={<ReceiptText size={25} />}
                title="No cash activation history"
                description="Cash payments recorded through this administration page will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Student</th>
                      <th className="px-5 py-4 font-semibold">School / Session</th>
                      <th className="px-5 py-4 font-semibold">Amount</th>
                      <th className="px-5 py-4 font-semibold">Receipt Reference</th>
                      <th className="px-5 py-4 font-semibold">Activated By</th>
                      <th className="px-5 py-4 font-semibold">Date</th>
                      <th className="px-5 py-4 font-semibold">Reason</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {visibleAudits.map((audit) => (
                      <tr key={audit.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {audit.student_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {audit.admission_number}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {audit.school_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {audit.session_name}
                          </p>
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {formatMoney(audit.amount)}
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {audit.cash_receipt_reference || "Not supplied"}
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {audit.activated_by_name}
                          </p>
                          <p className="mt-1 text-xs text-emerald-700">
                            Super Admin
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {formatDateTime(audit.activated_at)}
                        </td>

                        <td className="max-w-xs whitespace-normal px-5 py-4 text-slate-600">
                          {audit.reason || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              Showing {visibleAudits.length} audit records.
            </div>
          </section>
        </section>
      )}

      {showCreate && (
        <Modal
          onClose={closeCreateForm}
          title="Configure School Subscription"
        >
          <form onSubmit={handleCreateSubscription} className="space-y-5">
            {message && <Feedback message={message} />}

            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              Configure one subscription for a school and academic session.
              Each school may use only one payment model for a given session.
            </div>

            <FormField label="School" required>
              <select
                name="school_id"
                required
                value={selectedSchool}
                onChange={(event) => {
                  setSelectedSchool(event.target.value);
                  setSelectedSession("");
                  setMessage(null);
                }}
                className="form-input"
              >
                <option value="">Select school</option>
                {schools
                  .filter((school) => school.status === "active")
                  .map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label="Academic Session" required>
              <select
                name="session_id"
                required
                value={selectedSession}
                disabled={!selectedSchool}
                onChange={(event) =>
                  setSelectedSession(event.target.value)
                }
                className="form-input"
              >
                <option value="">Select academic session</option>
                {availableSessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}{" "}
                    {session.status !== "active"
                      ? `(${session.status})`
                      : ""}
                  </option>
                ))}
              </select>

              {selectedSchool && availableSessions.length === 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  This school has no academic sessions registered yet.
                </p>
              )}
            </FormField>

            <FormField label="Subscription Plan" required>
              <select
                name="plan_id"
                required
                value={selectedPlan}
                onChange={(event) => {
                  setSelectedPlan(event.target.value);
                  setMessage(null);
                }}
                className="form-input"
              >
                <option value="">Select subscription plan</option>
                {plans
                  .filter((plan) => plan.is_active)
                  .map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.plan_name}
                    </option>
                  ))}
              </select>
            </FormField>

            <input
              type="hidden"
              name="payment_model"
              value={validSelectedModel ? selectedModel : ""}
            />

            {selectedModel === "free_trial" && (
              <div className="space-y-4 rounded-xl border border-slate-200 p-4">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Trial Period
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Trial access will only be active within these approved dates.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Trial Start Date" required>
                    <input
                      type="date"
                      name="trial_start_date"
                      required
                      value={trialStart}
                      onChange={(event) =>
                        setTrialStart(event.target.value)
                      }
                      className="form-input"
                    />
                  </FormField>

                  <FormField label="Trial End Date" required>
                    <input
                      type="date"
                      name="trial_end_date"
                      required
                      min={trialStart || undefined}
                      value={trialEnd}
                      onChange={(event) =>
                        setTrialEnd(event.target.value)
                      }
                      className="form-input"
                    />
                  </FormField>
                </div>
              </div>
            )}

            {selectedModel === "school_paid" && (
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Agreed School Subscription Fee
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter the amount negotiated between the school and the
                    EduCore360 team for the complete academic session.
                  </p>
                </div>

                <FormField label="Agreed Amount (₦)" required>
                  <input
                    type="number"
                    name="agreed_school_amount"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 150000"
                    className="form-input"
                  />
                </FormField>

                <p className="text-xs text-amber-700">
                  The subscription will remain inactive until payment has been verified.
                </p>
              </div>
            )}

            {selectedModel === "student_paid" && (
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Student Session Access Fee
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    This is the agreed amount each student pays once for access
                    to designated student portal services throughout the full
                    academic session.
                  </p>
                </div>

                <FormField label="Agreed Fee Per Student (₦)" required>
                  <input
                    type="number"
                    name="agreed_student_amount"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 5000"
                    className="form-input"
                  />
                </FormField>
              </div>
            )}

            {!selectedModel && (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                Select a plan to display its configuration fields.
              </div>
            )}

            {selectedPlan && !validSelectedModel && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                The selected plan has an unrecognized subscription model.
                Please check its plan type in the Plan Catalogue.
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeCreateForm}
                disabled={submitting}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !validSelectedModel ||
                  !selectedSchool ||
                  !selectedSession
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus size={17} />
                    Save Subscription
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingPlan && (
        <Modal
          onClose={() => !submitting && setEditingPlan(null)}
          title={`Edit ${editingPlan.plan_name}`}
        >
          <form onSubmit={handlePlanUpdate} className="space-y-5">
            {message && <Feedback message={message} />}

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Plan code
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {editingPlan.plan_code}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                The plan type and code are fixed to preserve existing subscription records.
              </p>
            </div>

            <FormField label="Plan Description">
              <textarea
                name="description"
                rows={4}
                maxLength={1000}
                value={planDescription}
                onChange={(event) =>
                  setPlanDescription(event.target.value)
                }
                placeholder="Describe what this plan provides..."
                className="form-input min-h-28 resize-y"
              />
            </FormField>

            <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                name="is_active"
                defaultChecked={editingPlan.is_active}
                className="h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">
                  Plan is active
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  Inactive plans cannot be selected for new subscriptions.
                </span>
              </span>
            </label>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                disabled={submitting}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={17} />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {cashStudent && (
        <Modal
          title="Record Student Cash Payment"
          onClose={() => {
            if (cashSubmitting) return;
            setCashStudent(null);
            setCashMessage(null);
          }}
        >
          <form onSubmit={handleCashActivation} className="space-y-5">
            {cashMessage && <Feedback message={cashMessage} />}

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="flex items-start gap-2">
                <ShieldCheck size={19} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">Super Admin cash activation</p>
                  <p className="mt-1">
                    Only activate this student after confirming that the cash
                    payment has actually been received.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Student
              </p>
              <p className="mt-1 font-bold text-slate-900">
                {getStudentName(cashStudent)}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Admission No: {cashStudent.admission_number}
              </p>

              <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">School</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {cashStudent.school_name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Academic Session</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {cashStudent.session_name}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-500">
                    Agreed Student Session Access Fee
                  </p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">
                    {formatMoney(cashStudent.amount_due)}
                  </p>
                </div>
              </div>
            </div>

            <FormField label="Cash Receipt Reference">
              <input
                name="cash_receipt_reference"
                type="text"
                maxLength={120}
                placeholder="Enter receipt number or payment reference"
                className="form-input"
              />
            </FormField>

            <FormField label="Reason / Notes">
              <textarea
                name="reason"
                rows={3}
                maxLength={1000}
                placeholder="Optional explanation or payment details..."
                className="form-input resize-y"
              />
            </FormField>

            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">
              This action records the cash payment, grants access for the
              selected academic session and creates an audit record containing
              the responsible administrator, amount, receipt reference and
              activation time. It cannot be used to activate a different
              student's account or another session.
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setCashStudent(null);
                  setCashMessage(null);
                }}
                disabled={cashSubmitting}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={cashSubmitting || cashStudent.amount_due <= 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cashSubmitting ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <Banknote size={17} />
                    Confirm Cash Payment
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
        active
          ? "border-emerald-700 text-emerald-800"
          : "border-transparent text-slate-500 hover:text-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

function Feedback({ message }: { message: SubscriptionActionResult }) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        message.success
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {message.success ? (
        <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
      ) : (
        <AlertCircle size={19} className="mt-0.5 shrink-0" />
      )}
      <p>{message.message}</p>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          {icon}
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
    </div>
  );
}

function MiniSummary({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span className="text-emerald-700">{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="px-6 py-16 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        {icon}
      </div>
      <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-sm font-semibold text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-xs text-slate-500">
              EduCore360 Platform Administration
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  color,
}: {
  label: string;
  onClick: () => void;
  color: "emerald" | "blue" | "amber" | "red";
}) {
  const colors = {
    emerald: "border-emerald-200 text-emerald-700 hover:bg-emerald-50",
    blue: "border-blue-200 text-blue-700 hover:bg-blue-50",
    amber: "border-amber-200 text-amber-700 hover:bg-amber-50",
    red: "border-red-200 text-red-700 hover:bg-red-50",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${colors[color]}`}
    >
      {label}
    </button>
  );
}
