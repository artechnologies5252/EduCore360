
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

type SearchParams = Promise<{
  session?: string;
  term?: string;
  section?: string;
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
    submitted: "bg-blue-50 text-blue-700",
    returned: "bg-amber-50 text-amber-700",
    draft: "bg-slate-100 text-slate-700",
    published: "bg-green-50 text-green-700",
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

const teacherSections = [
  { id: "overview", label: "Overview", number: "01" },
  { id: "add-scores", label: "Add Scores", number: "02" },
  { id: "spreadsheet", label: "Subjects Spreadsheet", number: "03" },
  { id: "ratings", label: "Psychomotor & Affective", number: "04" },
  { id: "preview", label: "Preview Result", number: "05" },
  { id: "submit", label: "Submit Results", number: "06" },
];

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

  const [sessionsResponse, classesResponse, termsResponse, armsResponse] =
    await Promise.all([
      supabase
        .from("academic_sessions")
        .select("id, name, start_date, end_date, is_current, status")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),

      supabase
        .from("classes")
        .select("id, name, category_id")
        .eq("school_id", schoolId)
        .order("name"),

      supabase
        .from("academic_terms")
        .select(
          "id, session_id, name, term_number, start_date, end_date, is_current"
        )
        .eq("school_id", schoolId)
        .order("term_number"),

      supabase
        .from("class_arms")
        .select("id, class_id, name")
        .eq("school_id", schoolId)
        .order("name"),
    ]);

  const sessions = (sessionsResponse.data || []) as Row[];
  const classes = (classesResponse.data || []) as Row[];
  const allTerms = (termsResponse.data || []) as Row[];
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

  const selectedSection = teacherSections.some(
    (item) => item.id === params.section
  )
    ? params.section!
    : "overview";

  let teacherId: string | null = null;
  let formTeacherAssignments: Row[] = [];
  let subjectTeacherAssignments: Row[] = [];

  if (isTeacher && context.userId && selectedSession) {
    const { data: teacher } = await supabase
      .from("teachers")
      .select("id")
      .eq("school_id", schoolId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();

    teacherId = teacher?.id || null;

    if (teacherId) {
      const [formResponse, subjectResponse] = await Promise.all([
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

      formTeacherAssignments = formResponse.data || [];
      subjectTeacherAssignments = subjectResponse.data || [];
    }
  }

  const submissionResponse =
    selectedSession && selectedTerm && isTeacher
      ? await supabase
          .from("term_result_submissions")
          .select(
            "id, session_id, term_id, class_id, class_arm_id, status, submitted_at, reviewed_at, review_comment"
          )
          .eq("school_id", schoolId)
          .eq("session_id", selectedSession.id)
          .eq("term_id", selectedTerm.id)
      : { data: [] };

  const submissions = (submissionResponse.data || []) as Row[];

  const getClassName = (classId: string) =>
    classes.find((item) => item.id === classId)?.name || "Unknown class";

  const getArmName = (armId: string | null) => {
    if (!armId) return "Class level / No arm";
    return arms.find((item) => item.id === armId)?.name || "Unknown arm";
  };

  function getAssignmentUnits(assignment: Row) {
    if (assignment.class_arm_id) {
      return arms.filter((arm) => arm.id === assignment.class_arm_id);
    }

    const classArms = arms.filter(
      (arm) => arm.class_id === assignment.class_id
    );

    return classArms.length > 0
      ? classArms
      : [{ id: null, class_id: assignment.class_id, name: "Class level" }];
  }

  async function createSubmission(formData: FormData) {
    "use server";

    const currentContext = await requireSchoolWorkspaceRole(["teacher"]);

    const sessionId = String(formData.get("session_id") || "");
    const termId = String(formData.get("term_id") || "");
    const classId = String(formData.get("class_id") || "");
    const armValue = String(formData.get("class_arm_id") || "");

    if (!sessionId || !termId || !classId) {
      throw new Error("Select the academic session, term and class.");
    }

    const db = await createClient();

    const { data, error } = await db.rpc(
      "create_term_result_submission",
      {
        p_session_id: sessionId,
        p_term_id: termId,
        p_class_id: classId,
        p_class_arm_id: armValue || null,
      }
    );

    if (error) {
      throw new Error(messageFromError(error));
    }

    if (data?.success === false) {
      throw new Error(data.message || "The draft could not be created.");
    }

    revalidatePath("/dashboard/results");
  }

  async function submitResults(formData: FormData) {
    "use server";

    await requireSchoolWorkspaceRole(["teacher"]);

    const submissionId = String(formData.get("submission_id") || "");

    if (!submissionId) {
      throw new Error("The result submission could not be identified.");
    }

    const db = await createClient();

    const { data, error } = await db.rpc(
      "submit_term_class_results",
      {
        p_submission_id: submissionId,
      }
    );

    if (error) {
      throw new Error(messageFromError(error));
    }

    if (data?.success === false) {
      throw new Error(data.message || "The results could not be submitted.");
    }

    revalidatePath("/dashboard/results");
  }

  const draftCount = submissions.filter(
    (item) => item.status === "draft"
  ).length;

  const submittedCount = submissions.filter(
    (item) => item.status === "submitted"
  ).length;

  const returnedCount = submissions.filter(
    (item) => item.status === "returned"
  ).length;

  const sectionUrl = (section: string) => {
    const query = new URLSearchParams();

    if (selectedSession) query.set("session", selectedSession.id);
    if (selectedTerm) query.set("term", selectedTerm.id);

    query.set("section", section);

    return `/dashboard/results?${query.toString()}`;
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-sm font-medium text-brand">
          EduCore360 · Teacher Workspace
        </p>

        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Teacher Console
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Manage class results, enter subject scores, review student
          performance and submit completed results for School Admin review.
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Academic period
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Select the session and term for your result activities.
          </p>
        </div>

        <form method="GET" className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="section" value={selectedSection} />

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

        {selectedSession && selectedTerm && (
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-xs text-slate-500">
            <span>
              Session: {formatDate(selectedSession.start_date)} –{" "}
              {formatDate(selectedSession.end_date)}
            </span>

            <span>
              Term: {formatDate(selectedTerm.start_date)} –{" "}
              {formatDate(selectedTerm.end_date)}
            </span>
          </div>
        )}
      </section>

      {!selectedSession || !selectedTerm ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          No academic session or term is available. Set up an academic session
          and at least one term before managing results.
        </div>
      ) : (
        <>
          {isTeacher && (
            <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {teacherSections.map((section) => (
                <Link
                  key={section.id}
                  href={sectionUrl(section.id)}
                  className={`rounded-xl border p-3 transition ${
                    selectedSection === section.id
                      ? "border-brand bg-brand/5 text-brand"
                      : "border-line bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="block text-xs font-semibold opacity-60">
                    {section.number}
                  </span>
                  <span className="mt-1 block text-sm font-semibold">
                    {section.label}
                  </span>
                </Link>
              ))}
            </nav>
          )}

          {isTeacher && !teacherId && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Your account does not currently have an active linked teacher
              profile. Ask your School Admin to check your teacher account
              link.
            </div>
          )}

          {isTeacher && teacherId && (
            <>
              {selectedSection === "overview" && (
                <section className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: "Form Teacher classes",
                        value: formTeacherAssignments.length,
                      },
                      {
                        label: "Subject assignments",
                        value: subjectTeacherAssignments.length,
                      },
                      {
                        label: "Draft submissions",
                        value: draftCount,
                      },
                      {
                        label: "Submitted / returned",
                        value: `${submittedCount} / ${returnedCount}`,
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
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                    <h2 className="text-lg font-semibold text-slate-900">
                      My teaching responsibilities
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Your assignments are loaded from the existing teacher
                      assignment records. No assignments have been changed.
                    </p>

                    <div className="mt-5 grid gap-5 lg:grid-cols-2">
                      <div>
                        <h3 className="font-semibold text-slate-800">
                          Form Teacher assignments
                        </h3>

                        {formTeacherAssignments.length === 0 ? (
                          <p className="mt-3 text-sm text-slate-500">
                            No Form Teacher assignment found for this session.
                          </p>
                        ) : (
                          <div className="mt-3 space-y-2">
                            {formTeacherAssignments.map((assignment) => (
                              <div
                                key={assignment.id}
                                className="rounded-lg bg-slate-50 p-3 text-sm"
                              >
                                <p className="font-medium text-slate-800">
                                  {getClassName(assignment.class_id)}
                                </p>

                                <p className="mt-1 text-xs text-slate-500">
                                  {assignment.class_arm_id
                                    ? getArmName(assignment.class_arm_id)
                                    : "Class-level assignment"}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="font-semibold text-slate-800">
                          Subject Teacher assignments
                        </h3>

                        {subjectTeacherAssignments.length === 0 ? (
                          <p className="mt-3 text-sm text-slate-500">
                            No subject assignments found for this session.
                          </p>
                        ) : (
                          <div className="mt-3 space-y-2">
                            {subjectTeacherAssignments.map((assignment) => (
                              <div
                                key={assignment.id}
                                className="rounded-lg bg-slate-50 p-3 text-sm"
                              >
                                <p className="font-medium text-slate-800">
                                  {getClassName(assignment.class_id)}
                                </p>

                                <p className="mt-1 text-xs text-slate-500">
                                  {getArmName(assignment.class_arm_id)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {selectedSection === "add-scores" && (
                <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Add Scores
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Score entry will use the active assessment configuration
                    for the selected session, term and class.
                  </p>
                  <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                    First create or open a class result draft in the Submit
                    Results section. The next implementation step will connect
                    the configured score components and student score-entry
                    grid to the draft.
                  </p>
                </section>
              )}

              {selectedSection === "spreadsheet" && (
                <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Subjects Spreadsheet
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    The spreadsheet will display students against subjects
                    allocated to their exact class and class arm.
                  </p>
                  <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                    This section will be connected to the term-based score
                    records after the score-entry grid is implemented.
                  </p>
                </section>
              )}

              {selectedSection === "ratings" && (
                <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Psychomotor &amp; Affective
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Optional student behaviour, participation and skill
                    assessments.
                  </p>
                  <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    These ratings will remain optional. Missing ratings will
                    never prevent score calculation, result preview,
                    submission or publication.
                  </div>
                </section>
              )}

              {selectedSection === "preview" && (
                <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Preview Result
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review calculated subject totals, grades and student
                    performance before submission.
                  </p>
                  <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                    The preview will read automatically calculated
                    term_student_results. Teachers will not manually calculate
                    or publish results.
                  </p>
                </section>
              )}

              {selectedSection === "submit" && (
                <section className="space-y-5">
                  <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                    <h2 className="text-lg font-semibold text-slate-900">
                      Submit Results
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Create a draft for each assigned class or class arm.
                      Submit completed results for School Admin review.
                    </p>

                    {formTeacherAssignments.length === 0 ? (
                      <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                        You need a Form Teacher assignment to create and submit
                        class results.
                      </p>
                    ) : (
                      <div className="mt-5 space-y-4">
                        {formTeacherAssignments.map((assignment) => {
                          const units = getAssignmentUnits(assignment);

                          return (
                            <div
                              key={assignment.id}
                              className="rounded-xl border border-line p-4"
                            >
                              <h3 className="font-semibold text-slate-900">
                                {getClassName(assignment.class_id)}
                              </h3>

                              <div className="mt-3 space-y-3">
                                {units.map((arm: Row) => {
                                  const armId = arm.id || null;

                                  const submission = submissions.find(
                                    (item) =>
                                      item.class_id === assignment.class_id &&
                                      item.class_arm_id === armId
                                  );

                                  return (
                                    <div
                                      key={armId || "no-arm"}
                                      className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                      <div>
                                        <p className="text-sm font-medium text-slate-800">
                                          {arm.name}
                                        </p>

                                        <div className="mt-2">
                                          <Status
                                            value={
                                              submission?.status ||
                                              "Not started"
                                            }
                                          />
                                        </div>

                                        {submission?.review_comment && (
                                          <p className="mt-2 text-xs text-amber-700">
                                            Admin feedback:{" "}
                                            {submission.review_comment}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap gap-2">
                                        {!submission && (
                                          <form action={createSubmission}>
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
                                            <input
                                              type="hidden"
                                              name="class_id"
                                              value={assignment.class_id}
                                            />
                                            <input
                                              type="hidden"
                                              name="class_arm_id"
                                              value={armId || ""}
                                            />

                                            <button
                                              type="submit"
                                              className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                                            >
                                              Create draft
                                            </button>
                                          </form>
                                        )}

                                        {submission?.status === "draft" && (
                                          <Link
                                            href={sectionUrl("add-scores")}
                                            className="rounded-lg border border-line bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                          >
                                            Open score entry
                                          </Link>
                                        )}

                                        {submission?.status === "returned" && (
                                          <Link
                                            href={sectionUrl("add-scores")}
                                            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                                          >
                                            Correct returned results
                                          </Link>
                                        )}

                                        {(submission?.status === "draft" ||
                                          submission?.status === "returned") && (
                                          <form action={submitResults}>
                                            <input
                                              type="hidden"
                                              name="submission_id"
                                              value={submission.id}
                                            />

                                            <button
                                              type="submit"
                                              className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                                            >
                                              Submit for review
                                            </button>
                                          </form>
                                        )}

                                        {submission?.status === "submitted" && (
                                          <span className="rounded-lg bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700">
                                            Awaiting Admin review
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}

          {canOversee && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-900">
                Results administration
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                The School Admin review, return-for-correction and publication
                workspace will be connected separately to the new term-based
                result records.
              </p>
            </section>
          )}

          {(isStudent || isParent) && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-900">
                Published results
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Published results will be available when the student's
                academic-session payment entitlement has been verified.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
