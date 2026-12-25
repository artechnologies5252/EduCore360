"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  UserPlus,
  Search,
  School,
  Mail,
  Phone,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  PlayCircle,
  Ban,
  RefreshCw,
} from "lucide-react";

import {
  createSchoolAdministrator,
  updateSchoolAdministratorStatus,
  type AdministratorResult,
  type AdministratorStatus,
} from "./actions";

import type {
  AdministratorRecord,
  SchoolOption,
} from "./page";

type Props = {
  administrators: AdministratorRecord[];
  schools: SchoolOption[];
};

type PendingChange = {
  administrator: AdministratorRecord;
  status: AdministratorStatus;
};

export default function AdministratorsClient({
  administrators,
  schools,
}: Props) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [result, setResult] = useState<AdministratorResult | null>(null);
  const [actionResult, setActionResult] =
    useState<AdministratorResult | null>(null);
  const [pendingChange, setPendingChange] =
    useState<PendingChange | null>(null);

  const filteredAdministrators = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return administrators;

    return administrators.filter((admin) =>
      [
        admin.first_name,
        admin.last_name,
        admin.middle_name,
        admin.email,
        admin.phone,
        admin.school_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [administrators, search]);

  const activeCount = administrators.filter(
    (admin) => admin.status === "active"
  ).length;

  const inactiveCount = administrators.filter(
    (admin) => admin.status === "inactive"
  ).length;

  const suspendedCount = administrators.filter(
    (admin) => admin.status === "suspended"
  ).length;

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    setSubmitting(true);
    setResult(null);

    try {
      const response = await createSchoolAdministrator(formData);

      setResult(response);

      if (response.success) {
        form.reset();
        setShowForm(false);
        setActionResult(response);
        router.refresh();
      }
    } catch {
      setResult({
        success: false,
        message: "Unable to complete registration. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function closeForm() {
    if (submitting) return;
    setShowForm(false);
    setResult(null);
  }

  function requestStatusChange(
    administrator: AdministratorRecord,
    status: AdministratorStatus
  ) {
    setActionResult(null);
    setPendingChange({ administrator, status });
  }

  async function confirmStatusChange() {
    if (!pendingChange || updatingId) return;

    const { administrator, status } = pendingChange;

    setUpdatingId(administrator.id);
    setActionResult(null);

    try {
      const response = await updateSchoolAdministratorStatus(
        administrator.id,
        status
      );

      setActionResult(response);

      if (response.success) {
        setPendingChange(null);
        router.refresh();
      }
    } catch {
      setActionResult({
        success: false,
        message: "Unable to update this administrator. Please try again.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  function closeConfirmation() {
    if (updatingId) return;
    setPendingChange(null);
  }

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <ShieldCheck size={17} />
            PLATFORM ADMINISTRATION
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            School Administrators
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Create and manage administrator accounts across registered schools.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setResult(null);
            setShowForm(true);
          }}
          disabled={schools.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <UserPlus size={18} />
          Create Administrator
        </button>
      </div>

      {/* Operation feedback */}
      {actionResult && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            actionResult.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {actionResult.success ? (
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
          )}
          <span>{actionResult.message}</span>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Administrators"
          value={administrators.length}
          icon={<Users size={21} />}
          color="bg-blue-50 text-blue-700"
        />

        <SummaryCard
          label="Active"
          value={activeCount}
          icon={<CheckCircle2 size={21} />}
          color="bg-emerald-50 text-emerald-700"
        />

        <SummaryCard
          label="Inactive"
          value={inactiveCount}
          icon={<PauseCircle size={21} />}
          color="bg-amber-50 text-amber-700"
        />

        <SummaryCard
          label="Suspended"
          value={suspendedCount}
          icon={<ShieldCheck size={21} />}
          color="bg-red-50 text-red-700"
        />
      </div>

      {/* Directory */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">
              Administrator Directory
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              All registered school administrator accounts.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search administrators..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>

        {administrators.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Users size={27} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              No administrators registered
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Create the first school administrator account to begin managing school access.
            </p>

            <button
              type="button"
              onClick={() => setShowForm(true)}
              disabled={schools.length === 0}
              className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Create First Administrator
            </button>
          </div>
        ) : filteredAdministrators.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500">
            No administrators match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Administrator</th>
                  <th className="px-5 py-4 font-semibold">Contact</th>
                  <th className="px-5 py-4 font-semibold">Assigned School</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Date Created</th>
                  <th className="px-5 py-4 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredAdministrators.map((admin) => (
                  <tr
                    key={admin.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800">
                          {admin.first_name.charAt(0)}
                          {admin.last_name.charAt(0)}
                        </div>

                        <div>
                          <p className="font-semibold text-slate-900">
                            {admin.first_name} {admin.middle_name || ""}{" "}
                            {admin.last_name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            School Administrator
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 text-slate-700">
                        <Mail size={14} className="text-slate-400" />
                        {admin.email || "No email"}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <Phone size={13} className="text-slate-400" />
                        {admin.phone || "No phone"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 font-medium text-slate-800">
                        <School size={16} className="text-emerald-700" />
                        {admin.school_name}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={admin.status} />
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      {new Date(admin.created_at).toLocaleDateString(
                        "en-GB",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        {admin.status !== "active" && (
                          <button
                            type="button"
                            disabled={updatingId === admin.id}
                            onClick={() =>
                              requestStatusChange(admin, "active")
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <PlayCircle size={14} />
                            Activate
                          </button>
                        )}

                        {admin.status !== "inactive" && (
                          <button
                            type="button"
                            disabled={updatingId === admin.id}
                            onClick={() =>
                              requestStatusChange(admin, "inactive")
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                          >
                            <PauseCircle size={14} />
                            Deactivate
                          </button>
                        )}

                        {admin.status !== "suspended" && (
                          <button
                            type="button"
                            disabled={updatingId === admin.id}
                            onClick={() =>
                              requestStatusChange(admin, "suspended")
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <Ban size={14} />
                            Suspend
                          </button>
                        )}

                        {updatingId === admin.id && (
                          <Loader2
                            size={17}
                            className="animate-spin text-emerald-700"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
          Showing {filteredAdministrators.length} of{" "}
          {administrators.length} administrators
        </div>
      </section>

      {/* Registration modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Create School Administrator
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Register an administrator and assign a school.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={submitting}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                aria-label="Close registration form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="First Name" required>
                  <input
                    name="first_name"
                    required
                    maxLength={100}
                    placeholder="First name"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Last Name" required>
                  <input
                    name="last_name"
                    required
                    maxLength={100}
                    placeholder="Last name"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Middle Name">
                  <input
                    name="middle_name"
                    maxLength={100}
                    placeholder="Middle name (optional)"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Phone Number">
                  <input
                    name="phone"
                    type="tel"
                    maxLength={30}
                    placeholder="Phone number"
                    className="form-input"
                  />
                </FormField>
              </div>

              <FormField label="Email Address" required>
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={255}
                  placeholder="administrator@example.com"
                  className="form-input"
                />
              </FormField>

              <FormField label="Temporary Password" required>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                  placeholder="Minimum 12 characters"
                  className="form-input"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Provide a secure temporary password and communicate it privately to the administrator.
                </p>
              </FormField>

              <FormField label="Assign School" required>
                <select
                  name="school_id"
                  required
                  defaultValue=""
                  className="form-input"
                >
                  <option value="" disabled>
                    Select an active school
                  </option>

                  {schools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name} ({school.code})
                    </option>
                  ))}
                </select>
              </FormField>

              {schools.length === 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  No active schools are available. Register or activate a school before creating an administrator.
                </div>
              )}

              {result && (
                <div
                  className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    result.success
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  {result.success ? (
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                  )}
                  {result.message}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting || schools.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <UserPlus size={17} />
                      Create Administrator
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status confirmation modal */}
      {pendingChange && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`rounded-xl p-3 ${
                    pendingChange.status === "active"
                      ? "bg-emerald-50 text-emerald-700"
                      : pendingChange.status === "inactive"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-red-50 text-red-700"
                  }`}
                >
                  {pendingChange.status === "active" ? (
                    <PlayCircle size={23} />
                  ) : pendingChange.status === "inactive" ? (
                    <PauseCircle size={23} />
                  ) : (
                    <Ban size={23} />
                  )}
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Confirm Status Change
                  </h2>
                  <p className="text-xs text-slate-500">
                    Administrator account management
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeConfirmation}
                disabled={Boolean(updatingId)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-6 space-y-3 text-sm text-slate-600">
              <p>
                You are about to change the status of:
              </p>

              <p className="font-semibold text-slate-900">
                {pendingChange.administrator.first_name}{" "}
                {pendingChange.administrator.last_name}
              </p>

              <p>
                New status:{" "}
                <span className="font-bold capitalize text-slate-900">
                  {pendingChange.status}
                </span>
              </p>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                {pendingChange.status === "active"
                  ? "This action will restore the administrator's ability to sign in."
                  : "This action will block the administrator from signing in to EduCore360."}
              </div>
            </div>

            {actionResult && !actionResult.success && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {actionResult.message}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeConfirmation}
                disabled={Boolean(updatingId)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmStatusChange}
                disabled={Boolean(updatingId)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {updatingId ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <RefreshCw size={16} />
                    Confirm Change
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={`rounded-xl p-2.5 ${color}`}>
          {icon}
        </div>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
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
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700",
    inactive: "bg-amber-50 text-amber-700",
    suspended: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status}
    </span>
  );
}
