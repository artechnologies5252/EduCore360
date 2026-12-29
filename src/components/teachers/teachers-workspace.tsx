
"use client";

import {
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertCircle,
  Check,
  Edit2,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Users,
  UserCheck,
  UserX,
  X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type TeacherStatus =
  | "active"
  | "inactive"
  | "suspended"
  | "retired";

type Teacher = {
  id: string;
  school_id: string;
  user_id: string | null;
  employee_number: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  email: string | null;
  phone: string | null;
  qualification: string | null;
  specialization: string | null;
  employment_date: string | null;
  status: TeacherStatus;
  created_at: string;
  updated_at: string;
};

type TeacherForm = {
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  phone: string;
  qualification: string;
  specialization: string;
  employment_date: string;
  status: TeacherStatus;
};

const emptyTeacherForm = (): TeacherForm => ({
  first_name: "",
  last_name: "",
  middle_name: "",
  email: "",
  phone: "",
  qualification: "",
  specialization: "",
  employment_date: "",
  status: "active",
});

const teacherName = (teacher: Teacher) =>
  [
    teacher.first_name,
    teacher.middle_name,
    teacher.last_name,
  ]
    .filter(Boolean)
    .join(" ");

const formatDate = (date: string | null) => {
  if (!date) return "—";

  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const STATUS_OPTIONS: {
  value: TeacherStatus;
  label: string;
}[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
  { value: "retired", label: "Retired" },
];

export default function TeachersWorkspace({
  schoolId,
  canManage = true,
}: {
  schoolId: string | null;
  canManage?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);

  const [form, setForm] = useState<TeacherForm>(
    emptyTeacherForm
  );

  const loadTeachers = useCallback(async () => {
    if (!schoolId) {
      setTeachers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("teachers")
      .select(
        `
          id,
          school_id,
          user_id,
          employee_number,
          first_name,
          last_name,
          middle_name,
          email,
          phone,
          qualification,
          specialization,
          employment_date,
          status,
          created_at,
          updated_at
        `
      )
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (loadError) {
      setError(
        `Unable to load teacher records: ${loadError.message}`
      );
      setTeachers([]);
      setLoading(false);
      return;
    }

    setTeachers((data ?? []) as Teacher[]);
    setLoading(false);
  }, [schoolId, supabase]);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  const filteredTeachers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return teachers;

    return teachers.filter((teacher) => {
      return (
        teacherName(teacher).toLowerCase().includes(term) ||
        teacher.employee_number.toLowerCase().includes(term) ||
        (teacher.email ?? "").toLowerCase().includes(term) ||
        (teacher.phone ?? "").toLowerCase().includes(term) ||
        (teacher.qualification ?? "").toLowerCase().includes(term) ||
        (teacher.specialization ?? "").toLowerCase().includes(term) ||
        teacher.status.toLowerCase().includes(term)
      );
    });
  }, [teachers, search]);

  const activeCount = teachers.filter(
    (teacher) => teacher.status === "active"
  ).length;

  const inactiveCount = teachers.filter(
    (teacher) => teacher.status === "inactive"
  ).length;

  const otherStatusCount = teachers.filter(
    (teacher) =>
      teacher.status === "suspended" ||
      teacher.status === "retired"
  ).length;

  function openNewTeacher() {
    setEditing(null);
    setForm(emptyTeacherForm());
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  function openEditTeacher(teacher: Teacher) {
    setEditing(teacher);

    setForm({
      first_name: teacher.first_name,
      last_name: teacher.last_name,
      middle_name: teacher.middle_name ?? "",
      email: teacher.email ?? "",
      phone: teacher.phone ?? "",
      qualification: teacher.qualification ?? "",
      specialization: teacher.specialization ?? "",
      employment_date: teacher.employment_date
        ? teacher.employment_date.slice(0, 10)
        : "",
      status: teacher.status,
    });

    setError("");
    setNotice("");
    setModalOpen(true);
  }

  async function saveTeacher(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    const firstName = form.first_name.trim();
    const lastName = form.last_name.trim();

    if (!firstName || !lastName) {
      setError("First name and last name are required.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const now = new Date().toISOString();

    const payload = {
      first_name: firstName,
      last_name: lastName,
      middle_name: form.middle_name.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      qualification: form.qualification.trim() || null,
      specialization: form.specialization.trim() || null,
      employment_date: form.employment_date || null,
      status: form.status,
      updated_at: now,
    };

    if (editing) {
      // Employee number is deliberately excluded.
      // It remains permanently assigned by Supabase.
      const { error: updateError } = await supabase
        .from("teachers")
        .update(payload)
        .eq("id", editing.id)
        .eq("school_id", schoolId);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setNotice(
        `Teacher record updated successfully. Employee number: ${editing.employee_number}`
      );
    } else {
      // Do not supply employee_number.
      // The database trigger generates it automatically.
      const { data: insertedTeacher, error: insertError } =
        await supabase
          .from("teachers")
          .insert({
            ...payload,
            school_id: schoolId,
            user_id: null,
            created_at: now,
          })
          .select("employee_number")
          .single();

      if (insertError) {
        setError(
          insertError.code === "23505"
            ? "An employee-number conflict occurred. Please try again. If the problem persists, contact the system administrator."
            : `Unable to register teacher: ${insertError.message}`
        );

        setSaving(false);
        return;
      }

      if (!insertedTeacher?.employee_number) {
        setError(
          "The teacher was saved, but the generated employee number could not be retrieved. Please refresh the directory before trying again."
        );

        setSaving(false);
        await loadTeachers();
        return;
      }

      setNotice(
        `Teacher registered successfully. Employee number: ${insertedTeacher.employee_number}`
      );
    }

    setModalOpen(false);
    await loadTeachers();
    setSaving(false);
  }

  if (!schoolId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle size={18} />
          School profile required
        </div>

        <p className="mt-2">
          Your signed-in account does not currently have a
          school_id in user_profiles. Teacher records cannot
          be loaded until the account is linked to a school.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand">
            EduCore360 workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Teachers
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Manage teacher profiles, qualifications, employment
            information and teaching personnel records.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openNewTeacher}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Plus size={18} />
            Register teacher
          </button>
        )}
      </div>

      {/* Notifications */}
      {error && !modalOpen && (
        <Notice type="error" message={error} />
      )}

      {notice && (
        <Notice
          type="success"
          message={notice}
          onClose={() => setNotice("")}
        />
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total teachers"
          value={teachers.length}
          icon={<Users size={19} />}
        />

        <StatCard
          label="Active teachers"
          value={activeCount}
          icon={<UserCheck size={19} />}
        />

        <StatCard
          label="Inactive teachers"
          value={inactiveCount}
          icon={<UserX size={19} />}
        />

        <StatCard
          label="Suspended / retired"
          value={otherStatusCount}
          icon={<GraduationCap size={19} />}
        />
      </div>

      {/* Teacher directory */}
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-semibold">
              Teacher directory
            </h2>

            <p className="mt-1 text-xs text-muted">
              Teacher records belonging to your school.
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search name, employee number..."
              className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand sm:w-80"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted">
            <Loader2 size={18} className="animate-spin" />
            Loading teacher records...
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted">
              <GraduationCap size={22} />
            </div>

            <h3 className="mt-4 font-semibold">
              {teachers.length
                ? "No matching teachers"
                : "No teachers registered yet"}
            </h3>

            <p className="mt-1 text-sm text-muted">
              {teachers.length
                ? "Try another search term."
                : "Register a teacher to begin building your school's teacher directory."}
            </p>

            {!teachers.length && canManage && (
              <button
                type="button"
                onClick={openNewTeacher}
                className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
              >
                Register first teacher
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">
                    Teacher
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Employee number
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Contact
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Qualification
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Specialization
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Employment status
                  </th>

                  <th className="px-5 py-3 font-semibold">
                    Employment date
                  </th>

                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {filteredTeachers.map((teacher) => (
                  <tr
                    key={teacher.id}
                    className="align-top hover:bg-[#fafcfb]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-semibold uppercase text-brand">
                          {teacher.first_name.charAt(0)}
                          {teacher.last_name.charAt(0)}
                        </div>

                        <div>
                          <p className="font-semibold">
                            {teacherName(teacher)}
                          </p>

                          <p className="mt-0.5 text-xs text-muted">
                            {teacher.user_id
                              ? "Linked user account"
                              : "Teacher profile"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 font-medium">
                      {teacher.employee_number}
                    </td>

                    <td className="px-5 py-4">
                      {teacher.phone && (
                        <p>{teacher.phone}</p>
                      )}

                      {teacher.email && (
                        <p className="mt-0.5 text-xs text-muted">
                          {teacher.email}
                        </p>
                      )}

                      {!teacher.phone && !teacher.email && (
                        <span className="text-muted">—</span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {teacher.qualification || "—"}
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {teacher.specialization || "—"}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={teacher.status} />
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {formatDate(teacher.employment_date)}
                    </td>

                    <td className="px-5 py-4 text-right">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() =>
                            openEditTeacher(teacher)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                        >
                          <Edit2 size={14} />
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-line px-5 py-3 text-xs text-muted">
          Showing {filteredTeachers.length} of {teachers.length} teacher
          {teachers.length === 1 ? "" : "s"}
        </div>
      </section>

      {/* Registration / editing modal */}
      {modalOpen && (
        <Modal
          title={
            editing ? "Edit teacher record" : "Register teacher"
          }
          description={
            editing
              ? "Update this teacher's personal and employment information."
              : "Add a teacher to your school's teacher directory."
          }
          onClose={() => !saving && setModalOpen(false)}
        >
          <form
            onSubmit={saveTeacher}
            className="space-y-5"
          >
            {!editing ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <div className="flex items-center gap-2 font-semibold">
                  <Check size={17} />
                  Automatic employee number
                </div>

                <p className="mt-1">
                  EduCore360 will automatically generate a
                  permanent employee number when this teacher
                  is registered, for example TCH/DEMO/001.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-canvas p-3">
                <p className="text-xs font-medium text-muted">
                  Permanent employee number
                </p>

                <p className="mt-1 font-semibold">
                  {editing.employee_number}
                </p>

                <p className="mt-1 text-xs text-muted">
                  This number cannot be changed.
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Employment status" required>
                <select
                  required
                  value={form.status}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target.value as TeacherStatus,
                    })
                  }
                  className="form-input"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="First name" required>
                <input
                  required
                  value={form.first_name}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      first_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Last name" required>
                <input
                  required
                  value={form.last_name}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      last_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Middle name">
                <input
                  value={form.middle_name}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      middle_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Phone number">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      phone: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Email address">
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      email: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Qualification">
                <input
                  value={form.qualification}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      qualification: event.target.value,
                    })
                  }
                  placeholder="e.g. B.Ed, B.Sc, NCE"
                  className="form-input"
                />
              </Field>

              <Field label="Specialization">
                <input
                  value={form.specialization}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      specialization: event.target.value,
                    })
                  }
                  placeholder="e.g. Mathematics"
                  className="form-input"
                />
              </Field>

              <Field label="Employment date">
                <input
                  type="date"
                  value={form.employment_date}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      employment_date: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>
            </div>

            {error && (
              <Notice type="error" message={error} />
            )}

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                )}

                {editing
                  ? "Save changes"
                  : "Register teacher"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line p-5">
          <div>
            <h2 className="text-xl font-semibold">
              {title}
            </h2>

            <p className="mt-1 text-sm text-muted">
              {description}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-muted hover:bg-canvas"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{label}</p>

        <span className="rounded-xl bg-emerald-50 p-2.5 text-brand">
          {icon}
        </span>
      </div>

      <p className="mt-3 text-3xl font-semibold tracking-tight">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">
        {label}
        {required && (
          <span className="ml-1 text-red-600">*</span>
        )}
      </span>

      {children}
    </label>
  );
}

function StatusBadge({
  status,
}: {
  status: TeacherStatus;
}) {
  const styles: Record<TeacherStatus, string> = {
    active: "bg-emerald-50 text-emerald-700",
    inactive: "bg-slate-100 text-slate-600",
    suspended: "bg-amber-50 text-amber-700",
    retired: "bg-blue-50 text-blue-700",
  };

  const labels: Record<TeacherStatus, string> = {
    active: "Active",
    inactive: "Inactive",
    suspended: "Suspended",
    retired: "Retired",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

function Notice({
  type,
  message,
  onClose,
}: {
  type: "error" | "success";
  message: string;
  onClose?: () => void;
}) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
        type === "error"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      {type === "error" ? (
        <AlertCircle
          size={17}
          className="mt-0.5 shrink-0"
        />
      ) : (
        <Check size={17} className="shrink-0" />
      )}

      <span>{message}</span>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="ml-auto"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
