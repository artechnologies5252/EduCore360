
"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  School,
  Users,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
} from "lucide-react";
import { registerSchool } from "./actions";

type SchoolRecord = {
  id: string;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: string;
  created_at: string;
};

export default function SchoolsClient({
  schools,
}: {
  schools: SchoolRecord[];
}) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const filteredSchools = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return schools;

    return schools.filter(
      (school) =>
        school.name.toLowerCase().includes(term) ||
        school.code.toLowerCase().includes(term) ||
        (school.email || "").toLowerCase().includes(term)
    );
  }, [schools, search]);

  const activeCount = schools.filter(
    (school) => school.status === "active"
  ).length;

  const inactiveCount = schools.filter(
    (school) => school.status === "inactive"
  ).length;

  const suspendedCount = schools.filter(
    (school) => school.status === "suspended"
  ).length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setSuccess(false);

    const formData = new FormData(event.currentTarget);
    const result = await registerSchool(formData);

    setLoading(false);
    setMessage(result.message);
    setSuccess(result.success);

    if (result.success) {
      event.currentTarget.reset();
      window.location.reload();
    }
  }

  function statusStyle(status: string) {
    switch (status) {
      case "active":
        return "bg-emerald-50 text-emerald-700";
      case "inactive":
        return "bg-gray-100 text-gray-700";
      case "suspended":
        return "bg-red-50 text-red-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="text-sm font-medium text-emerald-600">
            Platform Administration
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Schools Management
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Register and manage schools on the EduCore360 platform.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(!showForm);
            setMessage("");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
          {showForm ? "Close Form" : "Register School"}
        </button>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2 rounded-lg p-4 text-sm ${
            success
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {success ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          {message}
        </div>
      )}

      {showForm && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">
            Register a New School
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Enter the school's basic registration information.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  School Name *
                </label>
                <input
                  name="name"
                  required
                  maxLength={200}
                  placeholder="Enter school name"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  School Code *
                </label>
                <input
                  name="code"
                  required
                  maxLength={50}
                  placeholder="e.g. EDU-LAF-001"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm uppercase outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Email Address
                </label>
                <input
                  name="email"
                  type="email"
                  maxLength={255}
                  placeholder="school@example.com"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Phone Number
                </label>
                <input
                  name="phone"
                  maxLength={30}
                  placeholder="Enter phone number"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  School Address
                </label>
                <textarea
                  name="address"
                  rows={3}
                  placeholder="Enter complete school address"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading && <Loader2 size={17} className="animate-spin" />}
                {loading ? "Registering..." : "Register School"}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Schools"
          value={schools.length}
          icon={<School size={20} />}
          color="bg-blue-50 text-blue-600"
        />
        <SummaryCard
          title="Active Schools"
          value={activeCount}
          icon={<CheckCircle2 size={20} />}
          color="bg-emerald-50 text-emerald-600"
        />
        <SummaryCard
          title="Inactive Schools"
          value={inactiveCount}
          icon={<Users size={20} />}
          color="bg-gray-100 text-gray-600"
        />
        <SummaryCard
          title="Suspended Schools"
          value={suspendedCount}
          icon={<AlertCircle size={20} />}
          color="bg-red-50 text-red-600"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-gray-900">
              Registered Schools
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {schools.length} school{schools.length === 1 ? "" : "s"} registered
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search schools..."
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {filteredSchools.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <School size={26} />
            </div>
            <h3 className="mt-4 font-semibold text-gray-900">
              {search ? "No matching schools found" : "No schools registered yet"}
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              {search
                ? "Try another school name, code or email."
                : "Register your first school to get started."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">School</th>
                  <th className="px-6 py-4 font-semibold">Code</th>
                  <th className="px-6 py-4 font-semibold">Contact</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Date Registered</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredSchools.map((school) => (
                  <tr key={school.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900">
                        {school.name}
                      </div>
                      <div className="mt-1 max-w-xs truncate text-xs text-gray-500">
                        {school.address || "No address provided"}
                      </div>
                    </td>

                    <td className="px-6 py-4 font-medium text-gray-700">
                      {school.code}
                    </td>

                    <td className="px-6 py-4">
                      <div className="text-gray-700">
                        {school.email || "—"}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        {school.phone || "No phone"}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle(
                          school.status
                        )}`}
                      >
                        {school.status}
                      </span>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays size={15} className="text-gray-400" />
                        {new Date(school.created_at).toLocaleDateString()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className={`rounded-lg p-2 ${color}`}>{icon}</div>
      </div>
      <p className="mt-4 text-3xl font-bold text-gray-900">{value}</p>
    </div>
  );
}
