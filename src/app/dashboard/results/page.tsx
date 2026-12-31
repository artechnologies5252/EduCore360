
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

type SearchParams = Promise<{
  session?: string;
  term?: string;
}>;

type Row = Record<string, any>;

function messageFromError(error: any) {
  return error?.message || "The operation could not be completed.";
}

function formatDate(value?: string | null) {
  if (!value) return "Not set";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Status({ value }: { value?: string | null }) {
  const status = value || "Not started";

  const styles: Record<string, string> = {
    active: "bg-green-50 text-green-700",
    current: "bg-green-50 text-green-700",
    submitted: "bg-blue-50 text-blue-700",
    returned: "bg-amber-50 text-amber-700",
    draft: "bg-slate-100 text-slate-700",
    published: "bg-green-50 text-green-700",
    completed: "bg-green-50 text-green-700",
    scheduled: "bg-blue-50 text-blue-700",
    pending: "bg-amber-50 text-amber-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status.toLowerCase()] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      )}
    </div>
  );
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const context = await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "vice_principal",
    "teacher",
    "student",
    "parent",
  ]);

  const supabase = await createClient();
  const params = await searchParams;

  const schoolId = context.schoolId;

  if (!schoolId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        A school workspace could not be identified for this account.
      </div>
    );
  }

  const isAdmin = context.roleNames.includes("school_admin");
  const isPrincipal = context.roleNames.includes("principal");
  const isVicePrincipal = context.roleNames.includes("vice_principal");
  const isTeacher = context.roleNames.includes("teacher");
  const isStudent = context.roleNames.includes("student");
  const isParent = context.roleNames.includes("parent");

  const canOversee = isAdmin || isPrincipal || isVicePrincipal;
  const canRelease = isAdmin;

  const [
    sessionsResponse,
    classesResponse,
    termsResponse,
    examinationsResponse,
    armsResponse,
  ] = await Promise.all([
    supabase
      .from("academic_sessions")
      .select("id, name, start_date, end_date, is_current, status")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false }),

    supabase
      .from("classes")
      .select("id, name")
      .eq("school_id", schoolId)
      .order("name"),

    supabase
      .from("academic_terms")
      .select("id, session_id, name, term_number, start_date, end_date, is_current")
      .eq("school_id", schoolId)
      .order("term_number"),

    supabase
      .from("examinations")
      .select(
        "id, session_id, term_id, class_id, name, examination_type, start_date, end_date, status"
      )
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false }),

    supabase
      .from("class_arms")
      .select("id, class_id, name")
      .eq("school_id", schoolId)
      .order("name"),
  ]);

  const sessions = (sessionsResponse.data || []) as Row[];
  const classes = (classesResponse.data || []) as Row[];
  const allTerms = (termsResponse.data || []) as Row[];
  const allExaminations = (examinationsResponse.data || []) as Row[];
  const arms = (armsResponse.data || []) as Row[];

  const selectedSession =
    sessions.find((item) => item.id === params.session) ||
    sessions.find((item) => item.is_current) ||
    sessions[0];

  const terms = selectedSession
    ? allTerms.filter((item) => item.session_id === selectedSession.id)
    : [];

  const selectedTerm =
    terms.find((item) => item.id === params.term) ||
    terms.find((item) => item.is_current) ||
    terms[0];

  const examinations = selectedSession
    ? allExaminations.filter(
        (item) => item.session_id === selectedSession.id
      )
    : [];

  const selectedTermExaminations = selectedTerm
    ? examinations.filter(
        (item) => !item.term_id || item.term_id === selectedTerm.id
      )
    : examinations;

  const [submissionResponse, releaseSettingsResponse, releaseRecordsResponse] =
    selectedSession && selectedTerm
      ? await Promise.all([
          supabase
            .from("class_result_submissions")
            .select(
              "id, examination_id, class_id, class_arm_id, status, submitted_at, reviewed_at, review_comment"
            )
            .eq("school_id", schoolId)
            .eq("session_id", selectedSession.id)
            .eq("term_id", selectedTerm.id),

          supabase
            .from("result_release_settings")
            .select("id, release_mode, scope_type")
            .eq("school_id", schoolId)
            .eq("session_id", selectedSession.id)
            .or(`term_id.is.null,term_id.eq.${selectedTerm.id}`),

          supabase
            .from("result_release_records")
            .select(
              "id, release_scope, release_mode, class_id, class_arm_id, released_at, remarks"
            )
            .eq("school_id", schoolId)
            .eq("session_id", selectedSession.id)
            .eq("term_id", selectedTerm.id),
        ])
      : [
          { data: [] },
          { data: [] },
          { data: [] },
        ];

  const submissions = (submissionResponse.data || []) as Row[];
  const releaseSettings = (releaseSettingsResponse.data || []) as Row[];
  const releaseRecords = (releaseRecordsResponse.data || []) as Row[];

  const termOverride = releaseSettings.find(
    (item) => item.scope_type === "term_override"
  );

  const sessionDefault = releaseSettings.find(
    (item) => item.scope_type === "session_default"
  );

  const releaseMode =
    termOverride?.release_mode ||
    sessionDefault?.release_mode ||
    "whole_school";

  let teacherId: string | null = null;
  let formTeacherAssignments: Row[] = [];
  let subjectTeacherAssignments: Row[] = [];

  if (isTeacher && context.userId && selectedSession) {
    const teacherResponse = await supabase
      .from("teachers")
      .select("id")
      .eq("school_id", schoolId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();

    teacherId = teacherResponse.data?.id || null;

    if (teacherId) {
      const [formAssignmentsResponse, subjectAssignmentsResponse] =
        await Promise.all([
          supabase
            .from("form_teacher_assignments")
            .select("id, class_id, class_arm_id, session_id")
            .eq("school_id", schoolId)
            .eq("teacher_id", teacherId)
            .eq("session_id", selectedSession.id),

          supabase
            .from("teacher_assignments")
            .select("id, class_id, class_arm_id, subject_id, session_id")
            .eq("school_id", schoolId)
            .eq("teacher_id", teacherId)
            .eq("session_id", selectedSession.id),
        ]);

      formTeacherAssignments = formAssignmentsResponse.data || [];
      subjectTeacherAssignments = subjectAssignmentsResponse.data || [];
    }
  }

  const getClassName = (classId: string) =>
    classes.find((item) => item.id === classId)?.name || "Unknown class";

  const getArmName = (armId: string | null) => {
    if (!armId) return "All arms / no arm";
    return arms.find((item) => item.id === armId)?.name || "Unknown arm";
  };

  async function submitClassResults(formData: FormData) {
    "use server";

    const currentContext = await requireSchoolWorkspaceRole(["teacher"]);

    if (!currentContext.schoolId || !currentContext.userId) {
      throw new Error("Your school account could not be verified.");
    }

    const db = await createClient();

    const examinationId = String(formData.get("examination_id") || "");
    const classId = String(formData.get("class_id") || "");
    const classArmValue = String(formData.get("class_arm_id") || "");
    const classArmId = classArmValue || null;
    const sessionId = String(formData.get("session_id") || "");
    const termId = String(formData.get("term_id") || "");

    if (!examinationId || !classId || !sessionId || !termId) {
      throw new Error("Required submission details are missing.");
    }

    const { data: teacher } = await db
      .from("teachers")
      .select("id")
      .eq("school_id", currentContext.schoolId)
      .eq("user_id", currentContext.userId)
      .eq("status", "active")
      .maybeSingle();

    if (!teacher) {
      throw new Error("Your active teacher profile could not be found.");
    }

    let assignmentQuery = db
      .from("form_teacher_assignments")
      .select("id")
      .eq("school_id", currentContext.schoolId)
      .eq("teacher_id", teacher.id)
      .eq("session_id", sessionId)
      .eq("class_id", classId);

    if (classArmId) {
      assignmentQuery = assignmentQuery.or(
        `class_arm_id.is.null,class_arm_id.eq.${classArmId}`
      );
    } else {
      assignmentQuery = assignmentQuery.is("class_arm_id", null);
    }

    const { data: assignment } = await assignmentQuery.limit(1).maybeSingle();

    if (!assignment) {
      throw new Error(
        "You are not assigned as Form Teacher to this class or class arm."
      );
    }

    const { data: examination } = await db
      .from("examinations")
      .select("id, session_id, term_id, class_id")
      .eq("id", examinationId)
      .eq("school_id", currentContext.schoolId)
      .eq("session_id", sessionId)
      .eq("class_id", classId)
      .maybeSingle();

    if (
      !examination ||
      (examination.term_id && examination.term_id !== termId)
    ) {
      throw new Error("The examination does not match this session and term.");
    }

    const { data: existing } = await db
      .from("class_result_submissions")
      .select("id, status")
      .eq("school_id", currentContext.schoolId)
      .eq("session_id", sessionId)
      .eq("term_id", termId)
      .eq("examination_id", examinationId)
      .eq("class_id", classId)
      .is("class_arm_id", classArmId)
      .maybeSingle();

    if (existing?.status === "submitted") {
      throw new Error("These class results have already been submitted.");
    }

    const submissionValues = {
      school_id: currentContext.schoolId,
      session_id: sessionId,
      term_id: termId,
      examination_id: examinationId,
      class_id: classId,
      class_arm_id: classArmId,
      status: "submitted",
    };

    const result = existing
      ? await db
          .from("class_result_submissions")
          .update({ status: "submitted" })
          .eq("id", existing.id)
      : await db
          .from("class_result_submissions")
          .insert(submissionValues);

    if (result.error) {
      throw new Error(messageFromError(result.error));
    }

    revalidatePath("/dashboard/results");
  }

  async function releaseResults(formData: FormData) {
    "use server";

    const currentContext = await requireSchoolWorkspaceRole(["school_admin"]);

    if (!currentContext.schoolId) {
      throw new Error("Your school account could not be verified.");
    }

    const db = await createClient();

    const sessionId = String(formData.get("session_id") || "");
    const termId = String(formData.get("term_id") || "");
    const scope = String(formData.get("release_scope") || "");
    const classId = String(formData.get("class_id") || "");
    const classArmId = String(formData.get("class_arm_id") || "");
    const remarks = String(formData.get("remarks") || "");

    if (!sessionId || !termId) {
      throw new Error("Select an academic session and term.");
    }

    if (scope !== "whole_school" && scope !== "class_arm") {
      throw new Error("Invalid release scope.");
    }

    if (scope === "class_arm" && (!classId || !classArmId)) {
      throw new Error("Select the class and class arm to release.");
    }

    const { data, error } = await db.rpc("release_student_results", {
      p_session_id: sessionId,
      p_term_id: termId,
      p_release_scope: scope,
      p_class_id: scope === "class_arm" ? classId : null,
      p_class_arm_id: scope === "class_arm" ? classArmId : null,
      p_remarks: remarks || null,
    });

    if (error) {
      throw new Error(messageFromError(error));
    }

    if (data?.success === false) {
      throw new Error(data?.message || "The results could not be released.");
    }

    revalidatePath("/dashboard/results");
  }

  const totalExaminations = selectedTermExaminations.length;
  const submittedCount = submissions.filter(
    (item) => item.status === "submitted"
  ).length;

  const publishedCount = releaseRecords.length;

  return (
    <div className="space-y-7">
      <div>
        <p className="text-sm font-medium text-brand">
          EduCore360 workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Examinations &amp; Results
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Manage examination activities, subject results, Form Teacher
          submissions and the controlled publication of student results.
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <SectionHeading
          title="Academic period"
          description="Choose the session and term whose examination and result records you want to view."
        />

        <form method="GET" className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Academic session
            </span>
            <select
              name="session"
              defaultValue={selectedSession?.id || ""}
              className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
            >
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}
                  {session.is_current ? " (Current)" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Academic term
            </span>
            <select
              name="term"
              defaultValue={selectedTerm?.id || ""}
              className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
            >
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Load academic period
            </button>
          </div>
        </form>

        {selectedSession && (
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-xs text-slate-500">
            <span>
              Session: {formatDate(selectedSession.start_date)} –{" "}
              {formatDate(selectedSession.end_date)}
            </span>
            {selectedTerm && (
              <span>
                Term: {formatDate(selectedTerm.start_date)} –{" "}
                {formatDate(selectedTerm.end_date)}
              </span>
            )}
          </div>
        )}
      </section>

      {!selectedSession || !selectedTerm ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          No academic session or term is available. Set up the academic
          session and its term before managing examinations and results.
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Examinations",
                value: totalExaminations,
                note: "For the selected period",
              },
              {
                label: "Submitted class results",
                value: submittedCount,
                note: "Awaiting or completed review",
              },
              {
                label: "Release records",
                value: publishedCount,
                note: "Recorded publication actions",
              },
              {
                label: "Release policy",
                value:
                  releaseMode === "class_by_class"
                    ? "Class by class"
                    : "Whole school",
                note: termOverride
                  ? "Term override"
                  : "Session default",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-line bg-white p-5 shadow-soft"
              >
                <p className="text-sm text-slate-500">{item.label}</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">{item.note}</p>
              </div>
            ))}
          </section>

          {canOversee && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <SectionHeading
                title="Examination register"
                description="Examinations configured for the selected academic session and term."
              />

              {selectedTermExaminations.length === 0 ? (
                <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No examinations have been configured for this period.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-3 py-3">Examination</th>
                        <th className="px-3 py-3">Class</th>
                        <th className="px-3 py-3">Type</th>
                        <th className="px-3 py-3">Start date</th>
                        <th className="px-3 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTermExaminations.map((exam) => (
                        <tr key={exam.id} className="border-b border-line last:border-0">
                          <td className="px-3 py-3 font-medium text-slate-800">
                            {exam.name}
                          </td>
                          <td className="px-3 py-3">
                            {getClassName(exam.class_id)}
                          </td>
                          <td className="px-3 py-3">
                            {exam.examination_type || "Not specified"}
                          </td>
                          <td className="px-3 py-3">
                            {formatDate(exam.start_date)}
                          </td>
                          <td className="px-3 py-3">
                            <Status value={exam.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {isTeacher && (
            <section className="space-y-5">
              <div>
                <SectionHeading
                  title="My teaching responsibilities"
                  description="Assignments are loaded from your existing teacher records for the selected session."
                />
              </div>

              {!teacherId ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  Your account does not currently have an active linked teacher
                  profile. Ask your School Admin to check the teacher account
                  link.
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-line bg-white p-5 shadow-soft">
                    <h3 className="font-semibold text-slate-900">
                      Form Teacher assignments
                    </h3>

                    {formTeacherAssignments.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-500">
                        You do not have a Form Teacher assignment for this
                        academic session.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-4">
                        {formTeacherAssignments.map((assignment) => {
                          const assignedArms = assignment.class_arm_id
                            ? arms.filter(
                                (arm) => arm.id === assignment.class_arm_id
                              )
                            : arms.filter(
                                (arm) => arm.class_id === assignment.class_id
                              );

                          const applicableArms =
                            assignedArms.length > 0
                              ? assignedArms
                              : [{ id: null, name: "Class level" }];

                          const classExams = selectedTermExaminations.filter(
                            (exam) => exam.class_id === assignment.class_id
                          );

                          return (
                            <div
                              key={assignment.id}
                              className="rounded-xl border border-line p-4"
                            >
                              <h4 className="font-medium text-slate-800">
                                {getClassName(assignment.class_id)}
                              </h4>

                              <div className="mt-3 space-y-3">
                                {applicableArms.map((arm: Row) => (
                                  <div
                                    key={arm.id || "class-level"}
                                    className="rounded-lg bg-slate-50 p-3"
                                  >
                                    <p className="text-sm font-medium text-slate-700">
                                      {arm.name}
                                    </p>

                                    {classExams.length === 0 ? (
                                      <p className="mt-2 text-xs text-slate-500">
                                        No examination is configured for this
                                        class in the selected period.
                                      </p>
                                    ) : (
                                      <div className="mt-3 space-y-3">
                                        {classExams.map((exam) => {
                                          const submission = submissions.find(
                                            (item) =>
                                              item.examination_id === exam.id &&
                                              item.class_id ===
                                                assignment.class_id &&
                                              item.class_arm_id === arm.id
                                          );

                                          return (
                                            <div
                                              key={exam.id}
                                              className="flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                              <div>
                                                <p className="text-sm font-medium text-slate-800">
                                                  {exam.name}
                                                </p>
                                                <div className="mt-1">
                                                  <Status
                                                    value={
                                                      submission?.status ||
                                                      "Not started"
                                                    }
                                                  />
                                                </div>
                                                {submission?.review_comment && (
                                                  <p className="mt-2 text-xs text-amber-700">
                                                    Review note:{" "}
                                                    {submission.review_comment}
                                                  </p>
                                                )}
                                              </div>

                                              <form action={submitClassResults}>
                                                <input
                                                  type="hidden"
                                                  name="examination_id"
                                                  value={exam.id}
                                                />
                                                <input
                                                  type="hidden"
                                                  name="class_id"
                                                  value={assignment.class_id}
                                                />
                                                <input
                                                  type="hidden"
                                                  name="class_arm_id"
                                                  value={arm.id || ""}
                                                />
                                                <input
                                                  type="hidden"
                                                  name="session_id"
                                                  value={selectedSession.id}
                                                />
                                                <input
                                                  type="hidden"
                                                  name="term_id"
                                                  value={selectedTerm.id}
                                                />
                                                <button
                                                  type="submit"
                                                  disabled={
                                                    submission?.status ===
                                                    "submitted"
                                                  }
                                                  className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:bg-slate-300"
                                                >
                                                  {submission?.status ===
                                                  "returned"
                                                    ? "Resubmit results"
                                                    : submission?.status ===
                                                        "submitted"
                                                      ? "Submitted"
                                                      : "Submit class results"}
                                                </button>
                                              </form>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-line bg-white p-5 shadow-soft">
                    <h3 className="font-semibold text-slate-900">
                      Subject Teacher assignments
                    </h3>

                    {subjectTeacherAssignments.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-500">
                        You do not have subject assignments for this academic
                        session.
                      </p>
                    ) : (
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[500px] text-left text-sm">
                          <thead>
                            <tr className="border-b border-line text-xs uppercase text-slate-500">
                              <th className="px-3 py-3">Class</th>
                              <th className="px-3 py-3">Class arm</th>
                              <th className="px-3 py-3">Subject ID</th>
                            </tr>
                          </thead>
                          <tbody>
                            {subjectTeacherAssignments.map((assignment) => (
                              <tr
                                key={assignment.id}
                                className="border-b border-line last:border-0"
                              >
                                <td className="px-3 py-3">
                                  {getClassName(assignment.class_id)}
                                </td>
                                <td className="px-3 py-3">
                                  {getArmName(assignment.class_arm_id)}
                                </td>
                                <td className="px-3 py-3 text-xs text-slate-500">
                                  {assignment.subject_id}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          )}

          {canOversee && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <SectionHeading
                title="Class result submissions"
                description="Monitor Form Teacher submissions for each examination and class arm."
              />

              {submissions.length === 0 ? (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No class result submissions have been recorded for this
                  period.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-3 py-3">Examination</th>
                        <th className="px-3 py-3">Class</th>
                        <th className="px-3 py-3">Arm</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Submitted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((submission) => {
                        const exam = selectedTermExaminations.find(
                          (item) => item.id === submission.examination_id
                        );

                        return (
                          <tr
                            key={submission.id}
                            className="border-b border-line last:border-0"
                          >
                            <td className="px-3 py-3 font-medium">
                              {exam?.name || "Examination"}
                            </td>
                            <td className="px-3 py-3">
                              {getClassName(submission.class_id)}
                            </td>
                            <td className="px-3 py-3">
                              {getArmName(submission.class_arm_id)}
                            </td>
                            <td className="px-3 py-3">
                              <Status value={submission.status} />
                            </td>
                            <td className="px-3 py-3 text-slate-500">
                              {formatDate(submission.submitted_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {canRelease && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <SectionHeading
                title="Publish student results"
                description="Only the School Admin can release results to student and parent portals. The database release function validates the configured release policy and submission completion."
              />

              <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                <p>
                  Effective release policy:{" "}
                  <strong className="text-slate-900">
                    {releaseMode === "class_by_class"
                      ? "Class by class"
                      : "Whole school"}
                  </strong>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {termOverride
                    ? "A term-level override is active."
                    : "The session default applies to this term."}
                </p>
              </div>

              <form action={releaseResults} className="mt-5 space-y-4">
                <input
                  type="hidden"
                  name="session_id"
                  value={selectedSession.id}
                />
                <input
                  type="hidden"
                  name="term_id"
                  value={selectedTerm.id}
                />

                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Release scope
                  </span>
                  <select
                    name="release_scope"
                    defaultValue={
                      releaseMode === "class_by_class"
                        ? "class_arm"
                        : "whole_school"
                    }
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="whole_school">
                      Whole school
                    </option>
                    <option value="class_arm">
                      One class arm
                    </option>
                  </select>
                  <span className="mt-1 block text-xs text-slate-500">
                    The database function will reject a release that does not
                    satisfy the school's configured policy.
                  </span>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Class (for class-arm release)
                    </span>
                    <select
                      name="class_id"
                      defaultValue=""
                      className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Select class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Class arm (for class-arm release)
                    </span>
                    <select
                      name="class_arm_id"
                      defaultValue=""
                      className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Select class arm</option>
                      {arms.map((item) => (
                        <option key={item.id} value={item.id}>
                          {getClassName(item.class_id)} — {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Release remarks (optional)
                  </span>
                  <textarea
                    name="remarks"
                    rows={3}
                    maxLength={1000}
                    placeholder="Enter an optional publication note..."
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                >
                  Release results
                </button>
              </form>

              {releaseRecords.length > 0 && (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="font-semibold text-slate-900">
                    Previous release records
                  </h3>
                  <div className="mt-3 space-y-2">
                    {releaseRecords.map((record) => (
                      <div
                        key={record.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-800">
                            {record.release_scope === "whole_school"
                              ? "Whole-school release"
                              : `${getClassName(record.class_id)} — ${getArmName(record.class_arm_id)}`}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatDate(record.released_at)}
                          </p>
                        </div>
                        <Status value="published" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {(isStudent || isParent) && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <SectionHeading
                title="Published results"
                description="Only results released by the School Admin are available in the student and parent portal."
              />
              <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Your published results will appear here when the student
                account and, where applicable, the parent-child relationship
                are matched to the school's records.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
