
"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Edit2,
  Loader2,
  Plus,
  RefreshCw,
  X,
  BookOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AcademicSession = {
  id: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  status: string;
  created_at: string;
  updated_at: string;
};

type AcademicTerm = {
  id: string;
  school_id: string;
  session_id: string;
  name: string;
  term_number: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
};

type SessionForm = {
  name: string;
  start_date: string;
  end_date: string;
};

type TermForm = {
  session_id: string;
  name: string;
  term_number: string;
  start_date: string;
  end_date: string;
};

const emptySessionForm = (): SessionForm => ({
  name: "",
  start_date: "",
  end_date: "",
});

const emptyTermForm = (): TermForm => ({
  session_id: "",
  name: "",
  term_number: "1",
  start_date: "",
  end_date: "",
});

const formatDate = (value: string | null) =>
  value
    ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString()
    : "Not set";

export default function AcademicsWorkspace({
  schoolId,
  canManage = false,
}: {
  schoolId: string | null;
  canManage?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [sessionModal, setSessionModal] = useState(false);
  const [termModal, setTermModal] = useState(false);

  const [editingSession, setEditingSession] =
    useState<AcademicSession | null>(null);

  const [editingTerm, setEditingTerm] =
    useState<AcademicTerm | null>(null);

  const [sessionForm, setSessionForm] =
    useState<SessionForm>(emptySessionForm);

  const [termForm, setTermForm] =
    useState<TermForm>(emptyTermForm);

  const loadAcademicData = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [sessionResult, termResult] = await Promise.all([
      supabase
        .from("academic_sessions")
        .select(
          "id, school_id, name, start_date, end_date, is_current, status, created_at, updated_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),

      supabase
        .from("academic_terms")
        .select(
          "id, school_id, session_id, name, term_number, start_date, end_date, is_current, created_at"
        )
        .eq("school_id", schoolId)
        .order("term_number", { ascending: true }),
    ]);

    if (sessionResult.error) {
      setError(
        `Unable to load academic sessions: ${sessionResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (termResult.error) {
      setError(
        `Unable to load academic terms: ${termResult.error.message}`
      );
      setLoading(false);
      return;
    }

    setSessions((sessionResult.data ?? []) as AcademicSession[]);
    setTerms((termResult.data ?? []) as AcademicTerm[]);

    setLoading(false);
  }, [schoolId, supabase]);

  useEffect(() => {
    void loadAcademicData();
  }, [loadAcademicData]);

  const currentSession = sessions.find(
    (session) => session.is_current
  );

  const currentTerm = terms.find(
    (term) => term.is_current
  );

  function openNewSession() {
    setEditingSession(null);
    setSessionForm(emptySessionForm());
    setError("");
    setSessionModal(true);
  }

  function openEditSession(session: AcademicSession) {
    setEditingSession(session);

    setSessionForm({
      name: session.name,
      start_date: session.start_date ?? "",
      end_date: session.end_date ?? "",
    });

    setError("");
    setSessionModal(true);
  }

  function openNewTerm() {
    setEditingTerm(null);

    setTermForm({
      ...emptyTermForm(),
      session_id: currentSession?.id ?? sessions[0]?.id ?? "",
    });

    setError("");
    setTermModal(true);
  }

  function openEditTerm(term: AcademicTerm) {
    setEditingTerm(term);

    setTermForm({
      session_id: term.session_id,
      name: term.name,
      term_number: String(term.term_number),
      start_date: term.start_date,
      end_date: term.end_date,
    });

    setError("");
    setTermModal(true);
  }

  async function saveSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = sessionForm.name.trim();

    if (!name) {
      setError("Enter an academic session name.");
      setSaving(false);
      return;
    }

    if (
      sessionForm.start_date &&
      sessionForm.end_date &&
      sessionForm.start_date > sessionForm.end_date
    ) {
      setError("The session end date cannot be earlier than its start date.");
      setSaving(false);
      return;
    }

    const payload = {
      name,
      start_date: sessionForm.start_date || null,
      end_date: sessionForm.end_date || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingSession
      ? await supabase
          .from("academic_sessions")
          .update(payload)
          .eq("id", editingSession.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("academic_sessions")
          .insert({
            ...payload,
            school_id: schoolId,
            is_current: false,
          });

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setSessionModal(false);
    setNotice(
      editingSession
        ? "Academic session updated successfully."
        : "Academic session created successfully."
    );

    await loadAcademicData();
    setSaving(false);
  }

  async function saveTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = termForm.name.trim();
    const termNumber = Number(termForm.term_number);

    if (!termForm.session_id) {
      setError("Select an academic session.");
      setSaving(false);
      return;
    }

    if (!name || !Number.isInteger(termNumber) || termNumber < 1) {
      setError("Enter a valid term name and term number.");
      setSaving(false);
      return;
    }

    if (!termForm.start_date || !termForm.end_date) {
      setError("Enter both the term start date and end date.");
      setSaving(false);
      return;
    }

    if (termForm.start_date > termForm.end_date) {
      setError("The term end date cannot be earlier than its start date.");
      setSaving(false);
      return;
    }

    const payload = {
      session_id: termForm.session_id,
      name,
      term_number: termNumber,
      start_date: termForm.start_date,
      end_date: termForm.end_date,
    };

    const result = editingTerm
      ? await supabase
          .from("academic_terms")
          .update(payload)
          .eq("id", editingTerm.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("academic_terms")
          .insert({
            ...payload,
            school_id: schoolId,
            is_current: false,
          });

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setTermModal(false);
    setNotice(
      editingTerm
        ? "Academic term updated successfully."
        : "Academic term created successfully."
    );

    await loadAcademicData();
    setSaving(false);
  }

  async function setCurrentSession(session: AcademicSession) {
    if (!schoolId || !canManage || session.is_current) return;

    setError("");
    setNotice("");

    setSaving(true);

    // Clear the previous current session before setting the new one.
    const clearResult = await supabase
      .from("academic_sessions")
      .update({
        is_current: false,
        updated_at: new Date().toISOString(),
      })
      .eq("school_id", schoolId);

    if (clearResult.error) {
      setError(clearResult.error.message);
      setSaving(false);
      return;
    }

    const updateResult = await supabase
      .from("academic_sessions")
      .update({
        is_current: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id)
      .eq("school_id", schoolId);

    if (updateResult.error) {
      setError(
        `The previous current session was cleared, but the new session could not be activated: ${updateResult.error.message}`
      );
      await loadAcademicData();
      setSaving(false);
      return;
    }

    setNotice(`${session.name} is now the current academic session.`);
    await loadAcademicData();
    setSaving(false);
  }

  async function setCurrentTerm(term: AcademicTerm) {
    if (!schoolId || !canManage || term.is_current) return;

    setError("");
    setNotice("");
    setSaving(true);

    // Only one current term is allowed within a session.
    const clearResult = await supabase
      .from("academic_terms")
      .update({ is_current: false })
      .eq("school_id", schoolId)
      .eq("session_id", term.session_id);

    if (clearResult.error) {
      setError(clearResult.error.message);
      setSaving(false);
      return;
    }

    const updateResult = await supabase
      .from("academic_terms")
      .update({ is_current: true })
      .eq("id", term.id)
      .eq("school_id", schoolId);

    if (updateResult.error) {
      setError(
        `The previous current term was cleared, but the new term could not be activated: ${updateResult.error.message}`
      );
      await loadAcademicData();
      setSaving(false);
      return;
    }

    setNotice(`${term.name} is now the current term.`);
    await loadAcademicData();
    setSaving(false);
  }

  function sessionName(sessionId: string) {
    return sessions.find((session) => session.id === sessionId)?.name ?? "Unknown session";
  }

  const termsBySession = useMemo(() => {
    return sessions.map((session) => ({
      session,
      terms: terms.filter((term) => term.session_id === session.id),
    }));
  }, [sessions, terms]);

  if (!schoolId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle size={18} />
          School profile required
        </div>
        <p className="mt-2">
          Your signed-in account is not currently linked to a school.
          Academic records cannot be loaded until the account has a school_id.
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
            Classes & Subjects
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Manage academic sessions and terms. Classes, class arms,
            subjects and class-subject assignments will be configured
            in the next stage.
          </p>
        </div>

        <button
          onClick={() => void loadAcademicData()}
          disabled={loading || saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold hover:bg-canvas disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && <Notice type="error" message={error} />}

      {notice && (
        <Notice
          type="success"
          message={notice}
          onClose={() => setNotice("")}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Academic sessions"
          value={sessions.length}
          icon={<CalendarDays size={19} />}
        />

        <StatCard
          label="Academic terms"
          value={terms.length}
          icon={<BookOpen size={19} />}
        />

        <StatCard
          label="Current session"
          value={currentSession?.name ?? "Not set"}
          icon={<Check size={19} />}
          isText
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Academic sessions</h2>
            <p className="mt-1 text-xs text-muted">
              Define the academic years operated by your school.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openNewSession}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Plus size={17} />
              Add session
            </button>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="No academic sessions"
            description="Create your first academic session to begin configuring your school's academic calendar."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3">Session</th>
                  <th className="px-5 py-3">Start date</th>
                  <th className="px-5 py-3">End date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-[#fafcfb]">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{session.name}</p>
                      {session.is_current && (
                        <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                          Current session
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {formatDate(session.start_date)}
                    </td>

                    <td className="px-5 py-4 text-muted">
                      {formatDate(session.end_date)}
                    </td>

                    <td className="px-5 py-4">
                      <span className="capitalize text-muted">
                        {session.status || "—"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        {canManage && (
                          <>
                            {!session.is_current && (
                              <button
                                onClick={() => void setCurrentSession(session)}
                                disabled={saving}
                                className="rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas disabled:opacity-50"
                              >
                                Set current
                              </button>
                            )}

                            <button
                              onClick={() => openEditSession(session)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                            >
                              <Edit2 size={14} />
                              Edit
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Academic terms</h2>
            <p className="mt-1 text-xs text-muted">
              Configure term dates within each academic session.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openNewTerm}
              disabled={sessions.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              Add term
            </button>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="Create an academic session first"
            description="Academic terms must belong to an existing academic session."
          />
        ) : terms.length === 0 ? (
          <EmptyState
            title="No academic terms"
            description="Add the first term to an academic session."
          />
        ) : (
          <div className="divide-y divide-line">
            {termsBySession.map(({ session, terms: sessionTerms }) => (
              <div key={session.id} className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{session.name}</h3>
                  {session.is_current && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      Current session
                    </span>
                  )}
                </div>

                {sessionTerms.length === 0 ? (
                  <p className="rounded-xl bg-canvas p-4 text-sm text-muted">
                    No terms have been added to this session.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-muted">
                        <tr>
                          <th className="px-3 py-2">Term</th>
                          <th className="px-3 py-2">Start date</th>
                          <th className="px-3 py-2">End date</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Actions</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-line">
                        {sessionTerms.map((term) => (
                          <tr key={term.id}>
                            <td className="px-3 py-3 font-medium">
                              {term.name}
                              <span className="ml-2 text-xs text-muted">
                                #{term.term_number}
                              </span>
                            </td>

                            <td className="px-3 py-3 text-muted">
                              {formatDate(term.start_date)}
                            </td>

                            <td className="px-3 py-3 text-muted">
                              {formatDate(term.end_date)}
                            </td>

                            <td className="px-3 py-3">
                              {term.is_current ? (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                                  Current term
                                </span>
                              ) : (
                                <span className="text-xs text-muted">
                                  Not current
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3">
                              <div className="flex justify-end gap-2">
                                {canManage && (
                                  <>
                                    {!term.is_current && (
                                      <button
                                        onClick={() => void setCurrentTerm(term)}
                                        disabled={saving}
                                        className="rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas disabled:opacity-50"
                                      >
                                        Set current
                                      </button>
                                    )}

                                    <button
                                      onClick={() => openEditTerm(term)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                                    >
                                      <Edit2 size={14} />
                                      Edit
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {sessionModal && (
        <Modal
          title={editingSession ? "Edit academic session" : "Add academic session"}
          description="Enter the academic year and its start and end dates."
          saving={saving}
          onClose={() => setSessionModal(false)}
        >
          <form onSubmit={saveSession} className="space-y-4">
            <Field label="Session name" required>
              <input
                required
                value={sessionForm.name}
                onChange={(event) =>
                  setSessionForm({
                    ...sessionForm,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. 2027/2028"
                className="form-input"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date">
                <input
                  type="date"
                  value={sessionForm.start_date}
                  onChange={(event) =>
                    setSessionForm({
                      ...sessionForm,
                      start_date: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="End date">
                <input
                  type="date"
                  value={sessionForm.end_date}
                  onChange={(event) =>
                    setSessionForm({
                      ...sessionForm,
                      end_date: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>
            </div>

            <p className="text-xs text-muted">
              You can leave session dates blank and update them later.
              Saving an edited session will not change its current-session status.
            </p>

            <ModalActions
              saving={saving}
              submitLabel={editingSession ? "Save changes" : "Create session"}
              onCancel={() => setSessionModal(false)}
            />
          </form>
        </Modal>
      )}

      {termModal && (
        <Modal
          title={editingTerm ? "Edit academic term" : "Add academic term"}
          description="Assign the term to an academic session and specify its dates."
          saving={saving}
          onClose={() => setTermModal(false)}
        >
          <form onSubmit={saveTerm} className="space-y-4">
            <Field label="Academic session" required>
              <select
                required
                value={termForm.session_id}
                onChange={(event) =>
                  setTermForm({
                    ...termForm,
                    session_id: event.target.value,
                  })
                }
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

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Term name" required>
                <input
                  required
                  value={termForm.name}
                  onChange={(event) =>
                    setTermForm({
                      ...termForm,
                      name: event.target.value,
                    })
                  }
                  placeholder="e.g. First Term"
                  className="form-input"
                />
              </Field>

              <Field label="Term number" required>
                <select
                  required
                  value={termForm.term_number}
                  onChange={(event) =>
                    setTermForm({
                      ...termForm,
                      term_number: event.target.value,
                    })
                  }
                  className="form-input"
                >
                  <option value="1">First Term (1)</option>
                  <option value="2">Second Term (2)</option>
                  <option value="3">Third Term (3)</option>
                </select>
              </Field>

              <Field label="Start date" required>
                <input
                  required
                  type="date"
                  value={termForm.start_date}
                  onChange={(event) =>
                    setTermForm({
                      ...termForm,
                      start_date: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="End date" required>
                <input
                  required
                  type="date"
                  value={termForm.end_date}
                  onChange={(event) =>
                    setTermForm({
                      ...termForm,
                      end_date: event.target.value,
                    })
                  }
                  className="form-input"
                />
              </Field>
            </div>

            <p className="text-xs text-muted">
              New terms are not automatically marked as current.
              Use the Set current action after saving when appropriate.
            </p>

            <ModalActions
              saving={saving}
              submitLabel={editingTerm ? "Save changes" : "Create term"}
              onCancel={() => setTermModal(false)}
            />
          </form>
        </Modal>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  isText = false,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  isText?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{label}</p>
        <span className="rounded-xl bg-emerald-50 p-2.5 text-brand">
          {icon}
        </span>
      </div>
      <p className={`mt-3 font-semibold tracking-tight ${isText ? "text-xl" : "text-3xl"}`}>
        {typeof value === "number" ? value.toLocaleString() : value}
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
  children: React.ReactNode;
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

function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted">
      <Loader2 size={18} className="animate-spin" />
      Loading academic records...
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="p-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted">
        <BookOpen size={22} />
      </div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">
        {description}
      </p>
    </div>
  );
}

function Modal({
  title,
  description,
  saving,
  onClose,
  children,
}: {
  title: string;
  description: string;
  saving: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line p-5">
          <div>
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{description}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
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

function ModalActions({
  saving,
  submitLabel,
  onCancel,
}: {
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row">
      <button
        type="button"
        onClick={onCancel}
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
        {submitLabel}
      </button>
    </div>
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
        <button onClick={onClose} className="ml-auto">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
