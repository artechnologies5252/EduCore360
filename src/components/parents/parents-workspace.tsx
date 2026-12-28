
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
  ChevronDown,
  Edit2,
  Link2,
  Loader2,
  Plus,
  Search,
  Users,
  UserRound,
  X,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Guardian = {
  id: string;
  school_id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  email: string | null;
  phone: string;
  alternative_phone: string | null;
  occupation: string | null;
  address: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
};

type StudentOption = {
  id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
};

type GuardianLink = {
  id: string;
  school_id: string;
  student_id: string;
  guardian_id: string;
  relationship: string;
  is_primary: boolean;
  receives_notifications: boolean;
};

type GuardianForm = {
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  phone: string;
  alternative_phone: string;
  occupation: string;
  address: string;
};

type LinkForm = {
  student_id: string;
  relationship: string;
  is_primary: boolean;
  receives_notifications: boolean;
};

const emptyGuardianForm = (): GuardianForm => ({
  first_name: "",
  last_name: "",
  middle_name: "",
  email: "",
  phone: "",
  alternative_phone: "",
  occupation: "",
  address: "",
});

const emptyLinkForm = (): LinkForm => ({
  student_id: "",
  relationship: "",
  is_primary: false,
  receives_notifications: true,
});

const guardianName = (guardian: Guardian) =>
  [guardian.first_name, guardian.middle_name, guardian.last_name]
    .filter(Boolean)
    .join(" ");

const studentName = (student: StudentOption) =>
  [student.first_name, student.middle_name, student.last_name]
    .filter(Boolean)
    .join(" ");

const RELATIONSHIPS = [
  "Father",
  "Mother",
  "Stepfather",
  "Stepmother",
  "Guardian",
  "Uncle",
  "Aunt",
  "Grandfather",
  "Grandmother",
  "Brother",
  "Sister",
  "Other",
];

export default function ParentsWorkspace({
  schoolId,
  canManage = true,
}: {
  schoolId: string | null;
  canManage?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [links, setLinks] = useState<GuardianLink[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");

  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);

  const [editing, setEditing] = useState<Guardian | null>(null);
  const [selectedGuardian, setSelectedGuardian] =
    useState<Guardian | null>(null);

  const [guardianForm, setGuardianForm] =
    useState<GuardianForm>(emptyGuardianForm);

  const [linkForm, setLinkForm] =
    useState<LinkForm>(emptyLinkForm);

  const loadData = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [
      guardianResult,
      studentResult,
      linkResult,
    ] = await Promise.all([
      supabase
        .from("parents_guardians")
        .select(
          "id, school_id, first_name, last_name, middle_name, email, phone, alternative_phone, occupation, address, user_id, created_at, updated_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),

      supabase
        .from("students")
        .select(
          "id, admission_number, first_name, last_name, middle_name"
        )
        .eq("school_id", schoolId)
        .order("first_name", { ascending: true }),

      supabase
        .from("student_guardians")
        .select(
          "id, school_id, student_id, guardian_id, relationship, is_primary, receives_notifications"
        )
        .eq("school_id", schoolId),
    ]);

    if (guardianResult.error) {
      setError(
        `Unable to load guardians: ${guardianResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (studentResult.error) {
      setError(
        `Unable to load students: ${studentResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (linkResult.error) {
      setError(
        `Unable to load student-guardian relationships: ${linkResult.error.message}`
      );
      setLoading(false);
      return;
    }

    setGuardians((guardianResult.data ?? []) as Guardian[]);
    setStudents((studentResult.data ?? []) as StudentOption[]);
    setLinks((linkResult.data ?? []) as GuardianLink[]);

    setLoading(false);
  }, [schoolId, supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const studentMap = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  );

  const guardianLinks = useMemo(
    () =>
      new Map(
        guardians.map((guardian) => [
          guardian.id,
          links.filter((link) => link.guardian_id === guardian.id),
        ])
      ),
    [guardians, links]
  );

  const filteredGuardians = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return guardians;

    return guardians.filter((guardian) => {
      const linkedStudents =
        guardianLinks.get(guardian.id) ?? [];

      const studentMatches = linkedStudents.some((link) => {
        const student = studentMap.get(link.student_id);
        if (!student) return false;

        return (
          studentName(student).toLowerCase().includes(term) ||
          student.admission_number.toLowerCase().includes(term)
        );
      });

      return (
        guardianName(guardian).toLowerCase().includes(term) ||
        guardian.phone.toLowerCase().includes(term) ||
        (guardian.email ?? "").toLowerCase().includes(term) ||
        (guardian.occupation ?? "").toLowerCase().includes(term) ||
        studentMatches
      );
    });
  }, [guardians, guardianLinks, studentMap, search]);

  const linkedGuardianCount = guardians.filter(
    (guardian) => (guardianLinks.get(guardian.id) ?? []).length > 0
  ).length;

  const totalRelationships = links.length;

  function openNewGuardian() {
    setEditing(null);
    setGuardianForm(emptyGuardianForm());
    setError("");
    setGuardianModalOpen(true);
  }

  function openEditGuardian(guardian: Guardian) {
    setEditing(guardian);

    setGuardianForm({
      first_name: guardian.first_name,
      last_name: guardian.last_name,
      middle_name: guardian.middle_name ?? "",
      email: guardian.email ?? "",
      phone: guardian.phone,
      alternative_phone: guardian.alternative_phone ?? "",
      occupation: guardian.occupation ?? "",
      address: guardian.address ?? "",
    });

    setError("");
    setGuardianModalOpen(true);
  }

  async function saveGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      first_name: guardianForm.first_name.trim(),
      last_name: guardianForm.last_name.trim(),
      middle_name: guardianForm.middle_name.trim() || null,
      email: guardianForm.email.trim() || null,
      phone: guardianForm.phone.trim(),
      alternative_phone:
        guardianForm.alternative_phone.trim() || null,
      occupation: guardianForm.occupation.trim() || null,
      address: guardianForm.address.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (editing) {
      const { error: updateError } = await supabase
        .from("parents_guardians")
        .update(payload)
        .eq("id", editing.id)
        .eq("school_id", schoolId);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setNotice("Parent/guardian record updated successfully.");
    } else {
      const { error: insertError } = await supabase
        .from("parents_guardians")
        .insert({
          ...payload,
          school_id: schoolId,
        });

      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }

      setNotice("Parent/guardian registered successfully.");
    }

    setGuardianModalOpen(false);
    await loadData();
    setSaving(false);
  }

  function openLinkGuardian(guardian: Guardian) {
    setSelectedGuardian(guardian);
    setLinkForm(emptyLinkForm());
    setError("");
    setLinkModalOpen(true);
  }

  async function saveGuardianLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage || !selectedGuardian) return;

    if (!linkForm.student_id || !linkForm.relationship) {
      setError("Select a student and specify the relationship.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const existingLink = links.find(
      (link) =>
        link.guardian_id === selectedGuardian.id &&
        link.student_id === linkForm.student_id
    );

    if (existingLink) {
      setError(
        "This guardian is already linked to the selected student."
      );
      setSaving(false);
      return;
    }

    if (linkForm.is_primary) {
      const { error: clearPrimaryError } = await supabase
        .from("student_guardians")
        .update({ is_primary: false })
        .eq("school_id", schoolId)
        .eq("student_id", linkForm.student_id)
        .eq("is_primary", true);

      if (clearPrimaryError) {
        setError(clearPrimaryError.message);
        setSaving(false);
        return;
      }
    }

    const { error: insertError } = await supabase
      .from("student_guardians")
      .insert({
        school_id: schoolId,
        student_id: linkForm.student_id,
        guardian_id: selectedGuardian.id,
        relationship: linkForm.relationship,
        is_primary: linkForm.is_primary,
        receives_notifications: linkForm.receives_notifications,
      });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    const student = studentMap.get(linkForm.student_id);

    setNotice(
      `${guardianName(selectedGuardian)} linked to ${
        student ? studentName(student) : "student"
      } successfully.`
    );

    setLinkModalOpen(false);
    await loadData();
    setSaving(false);
  }

  async function removeGuardianLink(link: GuardianLink) {
    if (!schoolId || !canManage) return;

    const confirmed = window.confirm(
      "Remove this guardian's link to the student? The guardian's main record will remain."
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    const { error: deleteError } = await supabase
      .from("student_guardians")
      .delete()
      .eq("id", link.id)
      .eq("school_id", schoolId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Student-guardian relationship removed.");
    await loadData();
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
          school_id in user_profiles. Parent and guardian records
          cannot be loaded until that account is linked to a school.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand">
            EduCore360 workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Parents &amp; Guardians
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Manage parent and guardian information, connect guardians
            to students and control notification preferences.
          </p>
        </div>

        {canManage && (
          <button
            onClick={openNewGuardian}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Plus size={18} />
            Add parent / guardian
          </button>
        )}
      </div>

      {error && !guardianModalOpen && !linkModalOpen && (
        <Notice type="error" message={error} />
      )}

      {notice && (
        <Notice
          type="success"
          message={notice}
          onClose={() => setNotice("")}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total parents / guardians"
          value={guardians.length}
          icon={<Users size={19} />}
        />
        <StatCard
          label="Linked guardians"
          value={linkedGuardianCount}
          icon={<UserRound size={19} />}
        />
        <StatCard
          label="Student relationships"
          value={totalRelationships}
          icon={<Link2 size={19} />}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-semibold">Guardian directory</h2>
            <p className="mt-1 text-xs text-muted">
              Parent and guardian records belonging to your school.
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, phone or student..."
              className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand sm:w-72"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted">
            <Loader2 size={18} className="animate-spin" />
            Loading parent and guardian records...
          </div>
        ) : filteredGuardians.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted">
              <Users size={22} />
            </div>
            <h3 className="mt-4 font-semibold">
              {guardians.length
                ? "No matching guardians"
                : "No parents or guardians registered yet"}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {guardians.length
                ? "Try another search term."
                : "Add a parent or guardian to begin building your directory."}
            </p>
            {!guardians.length && canManage && (
              <button
                onClick={openNewGuardian}
                className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
              >
                Add first parent / guardian
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Parent / Guardian</th>
                  <th className="px-5 py-3 font-semibold">Contact</th>
                  <th className="px-5 py-3 font-semibold">Occupation</th>
                  <th className="px-5 py-3 font-semibold">Linked students</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {filteredGuardians.map((guardian) => {
                  const guardianStudentLinks =
                    guardianLinks.get(guardian.id) ?? [];

                  return (
                    <tr key={guardian.id} className="align-top hover:bg-[#fafcfb]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-semibold uppercase text-brand">
                            {guardian.first_name[0]}
                            {guardian.last_name[0]}
                          </div>
                          <div>
                            <p className="font-semibold">
                              {guardianName(guardian)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {guardian.user_id
                                ? "Linked user account"
                                : "Contact record"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <p>{guardian.phone}</p>
                        {guardian.alternative_phone && (
                          <p className="mt-0.5 text-xs text-muted">
                            Alt: {guardian.alternative_phone}
                          </p>
                        )}
                        {guardian.email && (
                          <p className="mt-0.5 text-xs text-muted">
                            {guardian.email}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-muted">
                        {guardian.occupation || "—"}
                      </td>

                      <td className="px-5 py-4">
                        {guardianStudentLinks.length === 0 ? (
                          <span className="text-xs text-muted">
                            No student linked
                          </span>
                        ) : (
                          <div className="space-y-2">
                            {guardianStudentLinks.map((link) => {
                              const student = studentMap.get(link.student_id);

                              return (
                                <div key={link.id}>
                                  <p className="font-medium">
                                    {student
                                      ? studentName(student)
                                      : "Student record unavailable"}
                                  </p>
                                  {student && (
                                    <p className="text-xs text-muted">
                                      {student.admission_number}
                                    </p>
                                  )}
                                  <div className="mt-1 flex flex-wrap gap-1.5">
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                      {link.relationship}
                                    </span>
                                    {link.is_primary && (
                                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                                        Primary
                                      </span>
                                    )}
                                  </div>
                                  {canManage && (
                                    <button
                                      type="button"
                                      onClick={() => void removeGuardianLink(link)}
                                      className="mt-1 inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                                    >
                                      <Trash2 size={12} />
                                      Remove link
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {canManage && (
                          <div className="flex flex-col items-end gap-2">
                            <button
                              onClick={() => openLinkGuardian(guardian)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                            >
                              <Link2 size={14} />
                              Link student
                            </button>

                            <button
                              onClick={() => openEditGuardian(guardian)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                            >
                              <Edit2 size={14} />
                              Edit
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-line px-5 py-3 text-xs text-muted">
          {filteredGuardians.length} of {guardians.length} parent / guardian
          {guardians.length === 1 ? "" : "s"}
        </div>
      </section>

      {guardianModalOpen && (
        <Modal
          title={editing ? "Edit parent / guardian" : "Add parent / guardian"}
          description={
            editing
              ? "Update this person's contact and personal information."
              : "Register a parent or guardian before linking them to a student."
          }
          onClose={() => !saving && setGuardianModalOpen(false)}
        >
          <form onSubmit={saveGuardian} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" required>
                <input
                  required
                  value={guardianForm.first_name}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      first_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Last name" required>
                <input
                  required
                  value={guardianForm.last_name}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      last_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Middle name">
                <input
                  value={guardianForm.middle_name}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      middle_name: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Phone number" required>
                <input
                  required
                  type="tel"
                  value={guardianForm.phone}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      phone: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Alternative phone">
                <input
                  type="tel"
                  value={guardianForm.alternative_phone}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      alternative_phone: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Email address">
                <input
                  type="email"
                  value={guardianForm.email}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      email: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Occupation">
                <input
                  value={guardianForm.occupation}
                  onChange={(event) =>
                    setGuardianForm({
                      ...guardianForm,
                      occupation: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Residential address">
                  <textarea
                    rows={3}
                    value={guardianForm.address}
                    onChange={(event) =>
                      setGuardianForm({
                        ...guardianForm,
                        address: event.target.value,
                      })
                    }
                    className="form-input resize-y"
                  />
                </Field>
              </div>
            </div>

            {error && <Notice type="error" message={error} />}

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => setGuardianModalOpen(false)}
                disabled={saving}
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editing ? "Save changes" : "Register guardian"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {linkModalOpen && selectedGuardian && (
        <Modal
          title="Link guardian to student"
          description={`Connect ${guardianName(selectedGuardian)} to a student in your school.`}
          onClose={() => !saving && setLinkModalOpen(false)}
        >
          <form onSubmit={saveGuardianLink} className="space-y-5">
            <Field label="Student" required>
              <select
                required
                value={linkForm.student_id}
                onChange={(event) =>
                  setLinkForm({
                    ...linkForm,
                    student_id: event.target.value,
                  })
                }
                className="form-input"
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {studentName(student)} — {student.admission_number}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Relationship to student" required>
              <select
                required
                value={linkForm.relationship}
                onChange={(event) =>
                  setLinkForm({
                    ...linkForm,
                    relationship: event.target.value,
                  })
                }
                className="form-input"
              >
                <option value="">Select relationship</option>
                {RELATIONSHIPS.map((relationship) => (
                  <option key={relationship} value={relationship}>
                    {relationship}
                  </option>
                ))}
              </select>
            </Field>

            <div className="space-y-3 rounded-xl border border-line p-4">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={linkForm.is_primary}
                  onChange={(event) =>
                    setLinkForm({
                      ...linkForm,
                      is_primary: event.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-emerald-700"
                />
                <span>
                  <span className="font-medium">Primary guardian</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Mark this person as the primary guardian for the selected student.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={linkForm.receives_notifications}
                  onChange={(event) =>
                    setLinkForm({
                      ...linkForm,
                      receives_notifications: event.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-emerald-700"
                />
                <span>
                  <span className="font-medium">Receive notifications</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Allow this guardian to receive student-related notifications.
                  </span>
                </span>
              </label>
            </div>

            {error && <Notice type="error" message={error} />}

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                disabled={saving}
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || students.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                Link to student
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
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line p-5">
          <div>
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{description}</p>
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
        {required && <span className="ml-1 text-red-600">*</span>}
      </span>
      {children}
    </label>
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
        <AlertCircle size={17} className="mt-0.5 shrink-0" />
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
