"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AcademicSession = {
  id: string;
  name: string;
  is_current: boolean;
};

type ClassCategory = {
  id: string;
  name: string;
};

type SchoolClass = {
  id: string;
  name: string;
  category_id: string | null;
};

type ClassArm = {
  id: string;
  class_id: string;
  name: string;
};

type Subject = {
  id: string;
  name: string;
  code: string | null;
};

type Allocation = {
  id: string;
  school_id: string;
  session_id: string;
  class_id: string;
  class_arm_id: string | null;
  subject_id: string;
  allocation_type: "compulsory" | "elective";
};

type Scope = "category" | "class" | "arm";

export default function ClassSubjectAllocation({
  schoolId,
  canManage = false,
}: {
  schoolId: string;
  canManage?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [arms, setArms] = useState<ClassArm[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);

  const [sessionId, setSessionId] = useState("");
  const [scope, setScope] = useState<Scope>("category");
  const [categoryId, setCategoryId] = useState("");
  const [classId, setClassId] = useState("");
  const [armId, setArmId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [allocationType, setAllocationType] =
    useState<"compulsory" | "elective">("compulsory");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const [
      sessionResult,
      categoryResult,
      classResult,
      armResult,
      subjectResult,
    ] = await Promise.all([
      supabase
        .from("academic_sessions")
        .select("id, name, is_current")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),

      supabase
        .from("class_categories")
        .select("id, name")
        .eq("school_id", schoolId)
        .order("name"),

      supabase
        .from("classes")
        .select("id, name, category_id")
        .eq("school_id", schoolId)
        .order("name"),

      supabase
        .from("class_arms")
        .select("id, class_id, name")
        .eq("school_id", schoolId)
        .order("name"),

      supabase
        .from("subjects")
        .select("id, name, code")
        .eq("school_id", schoolId)
        .order("name"),
    ]);

    const firstError =
      sessionResult.error ||
      categoryResult.error ||
      classResult.error ||
      armResult.error ||
      subjectResult.error;

    if (firstError) {
      setError(`Unable to load allocation data: ${firstError.message}`);
      setLoading(false);
      return;
    }

    const loadedSessions = (sessionResult.data ?? []) as AcademicSession[];

    setSessions(loadedSessions);
    setCategories((categoryResult.data ?? []) as ClassCategory[]);
    setClasses((classResult.data ?? []) as SchoolClass[]);
    setArms((armResult.data ?? []) as ClassArm[]);
    setSubjects((subjectResult.data ?? []) as Subject[]);

    setSessionId((previous) => {
      if (previous && loadedSessions.some((s) => s.id === previous)) {
        return previous;
      }

      return (
        loadedSessions.find((s) => s.is_current)?.id ??
        loadedSessions[0]?.id ??
        ""
      );
    });

    setLoading(false);
  }, [schoolId, supabase]);

  const loadAllocations = useCallback(async () => {
    if (!sessionId) {
      setAllocations([]);
      return;
    }

    const result = await supabase
      .from("class_subjects")
      .select(
        "id, school_id, session_id, class_id, class_arm_id, subject_id, allocation_type"
      )
      .eq("school_id", schoolId)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });

    if (result.error) {
      setError(`Unable to load allocations: ${result.error.message}`);
      return;
    }

    setAllocations((result.data ?? []) as Allocation[]);
  }, [schoolId, sessionId, supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadAllocations();
  }, [loadAllocations]);

  const filteredClasses = useMemo(
    () =>
      scope === "category"
        ? classes.filter((item) => item.category_id === categoryId)
        : classes,
    [classes, categoryId, scope]
  );

  const filteredArms = useMemo(
    () => arms.filter((item) => item.class_id === classId),
    [arms, classId]
  );

  const className = (id: string) =>
    classes.find((item) => item.id === id)?.name ?? "Unknown class";

  const subjectName = (id: string) =>
    subjects.find((item) => item.id === id)?.name ?? "Unknown subject";

  const armName = (id: string | null) => {
    if (!id) return "All arms";

    return arms.find((item) => item.id === id)?.name ?? "Unknown arm";
  };

  function resetForm() {
    setCategoryId("");
    setClassId("");
    setArmId("");
    setSubjectId("");
    setAllocationType("compulsory");
  }

  async function saveAllocation() {
    if (!canManage) return;

    setError("");
    setNotice("");

    if (!sessionId) {
      setError("Select an academic session.");
      return;
    }

    if (!subjectId) {
      setError("Select a subject.");
      return;
    }

    let targetClasses: SchoolClass[] = [];

    if (scope === "category") {
      if (!categoryId) {
        setError("Select a class category.");
        return;
      }

      targetClasses = classes.filter(
        (item) => item.category_id === categoryId
      );
    }

    if (scope === "class") {
      if (!classId) {
        setError("Select a class.");
        return;
      }

      targetClasses = classes.filter((item) => item.id === classId);
    }

    if (scope === "arm") {
      if (!classId || !armId) {
        setError("Select a class and class arm.");
        return;
      }

      targetClasses = classes.filter((item) => item.id === classId);
    }

    if (targetClasses.length === 0) {
      setError("There are no eligible classes in the selected scope.");
      return;
    }

    const payload: Omit<Allocation, "id">[] = targetClasses.map(
      (schoolClass) => ({
        school_id: schoolId,
        session_id: sessionId,
        class_id: schoolClass.id,
        class_arm_id: scope === "arm" ? armId : null,
        subject_id: subjectId,
        allocation_type: allocationType,
      })
    );

    const existingKeys = new Set(
      allocations.map(
        (item) =>
          `${item.class_id}|${item.class_arm_id ?? "ALL"}|${item.subject_id}`
      )
    );

    const newRows = payload.filter(
      (item) =>
        !existingKeys.has(
          `${item.class_id}|${item.class_arm_id ?? "ALL"}|${item.subject_id}`
        )
    );

    if (newRows.length === 0) {
      setError(
        "This subject is already allocated to the selected class or classes."
      );
      return;
    }

    setSaving(true);

    const result = await supabase.from("class_subjects").insert(newRows);

    if (result.error) {
      setError(
        `Unable to save allocation: ${result.error.message}. Check whether an existing whole-class or arm-specific allocation overlaps this selection.`
      );
      setSaving(false);
      return;
    }

    setNotice(
      `Subject allocated successfully to ${newRows.length} ${
        newRows.length === 1 ? "class" : "classes"
      }.`
    );

    resetForm();
    await loadAllocations();
    setSaving(false);
  }

  async function deleteAllocation(allocation: Allocation) {
    if (!canManage) return;

    const confirmed = window.confirm(
      `Remove ${subjectName(allocation.subject_id)} from ${className(
        allocation.class_id
      )} – ${armName(allocation.class_arm_id)}?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");

    const result = await supabase
      .from("class_subjects")
      .delete()
      .eq("id", allocation.id)
      .eq("school_id", schoolId);

    if (result.error) {
      setError(`Unable to remove allocation: ${result.error.message}`);
      setSaving(false);
      return;
    }

    setNotice("Subject allocation removed successfully.");
    await loadAllocations();
    setSaving(false);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">Class–Subject Allocation</h2>
          <p className="mt-1 text-xs text-muted">
            Allocate compulsory and elective subjects to categories, classes
            or individual class arms.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadData();
            void loadAllocations();
          }}
          disabled={loading || saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:bg-canvas disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="space-y-5 p-5">
        {error && (
          <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={17} className="shrink-0" />
            {error}
          </div>
        )}

        {notice && (
          <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <Check size={17} className="shrink-0" />
            {notice}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted">
            <Loader2 size={18} className="animate-spin" />
            Loading allocation records...
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Academic session">
                <select
                  value={sessionId}
                  onChange={(event) => setSessionId(event.target.value)}
                  className="form-input"
                >
                  <option value="">Select academic session</option>
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.name}
                      {session.is_current ? " (Current)" : ""}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Allocation scope">
                <select
                  value={scope}
                  onChange={(event) => {
                    setScope(event.target.value as Scope);
                    setCategoryId("");
                    setClassId("");
                    setArmId("");
                  }}
                  className="form-input"
                >
                  <option value="category">All classes in a category</option>
                  <option value="class">Individual class – all arms</option>
                  <option value="arm">Individual class arm</option>
                </select>
              </Field>

              {scope === "category" && (
                <Field label="Class category">
                  <select
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                    className="form-input"
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {(scope === "class" || scope === "arm") && (
                <Field label="Class">
                  <select
                    value={classId}
                    onChange={(event) => {
                      setClassId(event.target.value);
                      setArmId("");
                    }}
                    className="form-input"
                  >
                    <option value="">Select class</option>
                    {classes.map((schoolClass) => (
                      <option key={schoolClass.id} value={schoolClass.id}>
                        {schoolClass.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {scope === "arm" && (
                <Field label="Class arm">
                  <select
                    value={armId}
                    onChange={(event) => setArmId(event.target.value)}
                    className="form-input"
                    disabled={!classId}
                  >
                    <option value="">Select class arm</option>
                    {filteredArms.map((arm) => (
                      <option key={arm.id} value={arm.id}>
                        {arm.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label="Subject">
                <select
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                  className="form-input"
                >
                  <option value="">Select subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                      {subject.code ? ` (${subject.code})` : ""}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Subject classification">
                <select
                  value={allocationType}
                  onChange={(event) =>
                    setAllocationType(
                      event.target.value as "compulsory" | "elective"
                    )
                  }
                  className="form-input"
                >
                  <option value="compulsory">Compulsory</option>
                  <option value="elective">Elective</option>
                </select>
              </Field>
            </div>

            {scope === "category" && categoryId && (
              <p className="rounded-xl bg-canvas p-3 text-xs text-muted">
                This allocation will cover {filteredClasses.length} class(es)
                in the selected category. Each allocation applies to all
                existing and future arms of its class.
              </p>
            )}

            {scope === "class" && classId && (
              <p className="rounded-xl bg-canvas p-3 text-xs text-muted">
                This allocation applies to the entire class, including all
                existing and future arms.
              </p>
            )}

            {scope === "arm" && armId && (
              <p className="rounded-xl bg-canvas p-3 text-xs text-muted">
                This allocation applies only to the selected class arm.
              </p>
            )}

            {canManage && (
              <div className="flex justify-end border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => void saveAllocation()}
                  disabled={saving || !sessionId || !subjectId}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Plus size={17} />
                  )}
                  Save allocation
                </button>
              </div>
            )}

            <div className="border-t border-line pt-5">
              <div className="mb-4 flex items-center gap-2">
                <BookOpen size={18} className="text-brand" />
                <h3 className="font-semibold">
                  Allocated subjects
                </h3>
                <span className="rounded-full bg-canvas px-2.5 py-1 text-xs text-muted">
                  {allocations.length}
                </span>
              </div>

              {!sessionId ? (
                <EmptyState message="Select an academic session to view allocations." />
              ) : allocations.length === 0 ? (
                <EmptyState message="No subjects have been allocated for this academic session." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                      <tr>
                        <th className="px-4 py-3">Class</th>
                        <th className="px-4 py-3">Arm</th>
                        <th className="px-4 py-3">Subject</th>
                        <th className="px-4 py-3">Classification</th>
                        {canManage && (
                          <th className="px-4 py-3 text-right">Action</th>
                        )}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-line">
                      {allocations.map((allocation) => (
                        <tr key={allocation.id}>
                          <td className="px-4 py-3 font-medium">
                            {className(allocation.class_id)}
                          </td>

                          <td className="px-4 py-3 text-muted">
                            {armName(allocation.class_arm_id)}
                          </td>

                          <td className="px-4 py-3 font-medium">
                            {subjectName(allocation.subject_id)}
                          </td>

                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                allocation.allocation_type === "compulsory"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-blue-50 text-blue-700"
                              }`}
                            >
                              {allocation.allocation_type}
                            </span>
                          </td>

                          {canManage && (
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  void deleteAllocation(allocation)
                                }
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                Remove
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl bg-canvas p-8 text-center text-sm text-muted">
      {message}
    </div>
  );
}
