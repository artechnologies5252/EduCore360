
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

type SearchParams = Promise<{
  session?: string;
  term?: string;
  section?: string;
  submission?: string;
  subject?: string;
  class_id?: string;
  class_arm_id?: string;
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

  const [
    sessionsResponse,
    classesResponse,
    termsResponse,
    armsResponse,
  ] = await Promise.all([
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
      .select("id, session_id, name, term_number, start_date, end_date, is_current")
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

  if (isTeacher && context.profileId && selectedSession) {
    const { data: teacher } = await supabase
      .from("teachers")
      .select("id")
      .eq("school_id", schoolId)
      .eq("user_id", context.profileId)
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

  const selectedSubmission =
    submissions.find((item) => item.id === params.submission) || null;

  const getClassName = (classId: string) =>
    classes.find((item) => item.id === classId)?.name || "Unknown class";

  const getArmName = (armId: string | null) => {
    if (!armId) return "Class level / No arm";
    return arms.find((arm) => arm.id === armId)?.name || "Unknown arm";
  };

  function getAssignmentUnits(assignment: Row) {
    if (assignment.class_arm_id) {
      const assignedArm = arms.find(
        (arm) =>
          arm.id === assignment.class_arm_id &&
          arm.class_id === assignment.class_id
      );

      return assignedArm ? [assignedArm] : [];
    }

    const classArms = arms.filter(
      (arm) => arm.class_id === assignment.class_id
    );

    return classArms.length > 0
      ? classArms
      : [
          {
            id: null,
            class_id: assignment.class_id,
            name: "Class level",
          },
        ];
  }

  // Build the available Form Teacher score-entry targets.
  const scoreTargets: Row[] = formTeacherAssignments.flatMap(
    (assignment) =>
      getAssignmentUnits(assignment).map((arm: Row) => ({
        class_id: assignment.class_id,
        class_arm_id: arm.id || null,
        class_name: getClassName(assignment.class_id),
        arm_name: arm.name,
        assignment_id: assignment.id,
      }))
  );

  // Preserve an explicitly selected submission's class when opening
  // an existing score-entry link. Otherwise use the selected target
  // or the teacher's first assigned class/arm.
  const selectedScoreTarget =
    scoreTargets.find(
      (target) =>
        target.class_id ===
          (params.class_id || selectedSubmission?.class_id) &&
        (target.class_arm_id || null) ===
          (params.class_arm_id ||
            selectedSubmission?.class_arm_id ||
            null)
    ) ||
    scoreTargets.find(
      (target) =>
        target.class_id === params.class_id &&
        (target.class_arm_id || null) === (params.class_arm_id || null)
    ) ||
    scoreTargets[0] ||
    null;

  async function createSubmission(formData: FormData) {
    "use server";

    await requireSchoolWorkspaceRole(["teacher"]);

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
      throw new Error(`Draft creation failed: ${error.message}`);
    }

    if (!data?.success || !data?.submission_id) {
      throw new Error(
        data?.message || "The database did not return a valid draft ID."
      );
    }

    revalidatePath("/dashboard/results");

    redirect(
      `/dashboard/results?session=${encodeURIComponent(sessionId)}&term=${encodeURIComponent(termId)}&section=submit`
    );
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
      { p_submission_id: submissionId }
    );

    if (error) throw new Error(messageFromError(error));
    if (data?.success === false) {
      throw new Error(data.message || "The results could not be submitted.");
    }

    revalidatePath("/dashboard/results");
  }

  async function saveScore(formData: FormData) {
    "use server";

    await requireSchoolWorkspaceRole(["teacher"]);

    let submissionId = String(formData.get("submission_id") || "");
    const sessionId = String(formData.get("session_id") || "");
    const termId = String(formData.get("term_id") || "");
    const classId = String(formData.get("class_id") || "");
    const armValue = String(formData.get("class_arm_id") || "");

    const studentId = String(formData.get("student_id") || "");
    const subjectId = String(formData.get("subject_id") || "");
    const assessmentTypeId = String(
      formData.get("assessment_type_id") || ""
    );
    const scoreValue = String(formData.get("score") ?? "").trim();
    const remarksValue = String(formData.get("remarks") || "").trim();

    if (
      !studentId ||
      !subjectId ||
      !assessmentTypeId ||
      scoreValue === ""
    ) {
      throw new Error("Complete the score field before saving.");
    }

    const score = Number(scoreValue);

    if (!Number.isFinite(score) || score < 0) {
      throw new Error("Enter a valid score.");
    }

    const db = await createClient();

    // Normally the Add Scores page has already created or reused
    // this submission. This fallback handles a missing ID safely.
    if (!submissionId) {
      if (!sessionId || !termId || !classId) {
        throw new Error(
          "The academic period or assigned class could not be identified."
        );
      }

      const { data: submissionData, error: submissionError } =
        await db.rpc("create_term_result_submission", {
          p_session_id: sessionId,
          p_term_id: termId,
          p_class_id: classId,
          p_class_arm_id: armValue || null,
        });

      if (submissionError) {
        throw new Error(
          `Could not prepare the result record: ${submissionError.message}`
        );
      }

      if (!submissionData?.success || !submissionData?.submission_id) {
        throw new Error(
          submissionData?.message ||
            "The database did not return a valid result record."
        );
      }

      submissionId = submissionData.submission_id;
    }

    const { data, error } = await db.rpc(
      "save_term_assessment_score",
      {
        p_submission_id: submissionId,
        p_student_id: studentId,
        p_subject_id: subjectId,
        p_assessment_type_id: assessmentTypeId,
        p_score: score,
        p_remarks: remarksValue || null,
      }
    );

    if (error) throw new Error(messageFromError(error));
    if (data?.success === false) {
      throw new Error(data.message || "The score could not be saved.");
    }

    revalidatePath("/dashboard/results");

    redirect(
      `/dashboard/results?session=${encodeURIComponent(
        sessionId
      )}&term=${encodeURIComponent(
        termId
      )}&section=add-scores&submission=${encodeURIComponent(
        submissionId
      )}&class_id=${encodeURIComponent(
        classId
      )}&class_arm_id=${encodeURIComponent(
        armValue
      )}&subject=${encodeURIComponent(subjectId)}`
    );
  }

  let scoreEntry: {
    submission: Row;
    students: Row[];
    subjects: Row[];
    components: Row[];
    assessments: Row[];
    results: Row[];
    configuration: Row | null;
  } | null = null;

  let scoreEntryMessage: string | null = null;

  if (selectedSection === "add-scores" && isTeacher) {
    if (!selectedSession || !selectedTerm) {
      scoreEntryMessage =
        "Select an academic session and term before entering scores.";
    } else if (!teacherId) {
      scoreEntryMessage =
        "Your account does not currently have an active linked teacher profile.";
    } else if (scoreTargets.length === 0) {
      scoreEntryMessage =
        "You do not have a Form Teacher class or class-arm assignment for this academic session. Ask your School Admin to check your assignment.";
    } else if (!selectedScoreTarget) {
      scoreEntryMessage =
        "Your assigned class could not be identified. Please check your Form Teacher assignment.";
    } else {
      const targetClassId = selectedScoreTarget.class_id;
      const targetArmId = selectedScoreTarget.class_arm_id || null;

      // Reuse the existing submission for this exact class/arm.
      let activeSubmission =
        submissions.find(
          (item) =>
            item.class_id === targetClassId &&
            (item.class_arm_id || null) === targetArmId
        ) || null;

      // Create the required submission record only when the teacher
      // opens Add Scores and no matching record already exists.
      if (!activeSubmission) {
        const { data: createdData, error: createdError } =
          await supabase.rpc("create_term_result_submission", {
            p_session_id: selectedSession.id,
            p_term_id: selectedTerm.id,
            p_class_id: targetClassId,
            p_class_arm_id: targetArmId,
          });

        if (createdError) {
          scoreEntryMessage = `Could not prepare the class result record: ${createdError.message}`;
        } else if (
          !createdData?.success ||
          !createdData?.submission_id
        ) {
          scoreEntryMessage =
            createdData?.message ||
            "The database did not return a valid class result record.";
        } else {
          // Fetch the exact record returned by the RPC.
          const { data: refreshedSubmission, error: refreshError } =
            await supabase
              .from("term_result_submissions")
              .select(
                "id, session_id, term_id, class_id, class_arm_id, status, submitted_at, reviewed_at, review_comment"
              )
              .eq("school_id", schoolId)
              .eq("id", createdData.submission_id)
              .maybeSingle();

          if (refreshError || !refreshedSubmission) {
            scoreEntryMessage =
              refreshError?.message ||
              "The class result record was created but could not be loaded.";
          } else {
            activeSubmission = refreshedSubmission as Row;
          }
        }
      }

      if (activeSubmission && !scoreEntryMessage) {
        if (
          activeSubmission.status !== "draft" &&
          activeSubmission.status !== "returned"
        ) {
          scoreEntryMessage =
            activeSubmission.status === "submitted"
              ? "This class result has already been submitted for review. It cannot be edited unless the School Admin returns it for correction."
              : "This submission is not open for score entry. Only draft or returned results can be edited.";
        } else {
          const selectedClass = classes.find(
            (item) => item.id === activeSubmission!.class_id
          );

          const [
            enrolmentsResponse,
            allocationsResponse,
            configsResponse,
          ] = await Promise.all([
            supabase
              .from("student_enrolments")
              .select("student_id")
              .eq("school_id", schoolId)
              .eq("session_id", activeSubmission.session_id)
              .eq("class_id", activeSubmission.class_id)
              .eq("status", "active")
              .or(
                `term_id.is.null,term_id.eq.${activeSubmission.term_id}`
              )
              .then(async (response) => {
                if (activeSubmission!.class_arm_id) {
                  return supabase
                    .from("student_enrolments")
                    .select("student_id")
                    .eq("school_id", schoolId)
                    .eq("session_id", activeSubmission!.session_id)
                    .eq("class_id", activeSubmission!.class_id)
                    .eq(
                      "class_arm_id",
                      activeSubmission!.class_arm_id
                    )
                    .eq("status", "active")
                    .or(
                      `term_id.is.null,term_id.eq.${activeSubmission!.term_id}`
                    );
                }

                return response;
              }),

            supabase
              .from("class_subjects")
              .select("subject_id, class_arm_id")
              .eq("school_id", schoolId)
              .eq("session_id", activeSubmission.session_id)
              .eq("class_id", activeSubmission.class_id),

            supabase
              .from("assessment_weight_configurations")
              .select(
                "id, term_id, class_category_id, class_id, configuration_name, version_number, status"
              )
              .eq("school_id", schoolId)
              .eq("session_id", activeSubmission.session_id)
              .eq("status", "active")
              .is("examination_type_id", null),
          ]);

          const enrolmentRows = (enrolmentsResponse.data || []) as Row[];

          const studentIds = [
            ...new Set(enrolmentRows.map((item) => item.student_id)),
          ];

          const allocationRows = (
            allocationsResponse.data || []
          ).filter(
            (item: Row) =>
              item.class_arm_id === null ||
              item.class_arm_id === activeSubmission!.class_arm_id
          ) as Row[];

          const subjectIds = [
            ...new Set(allocationRows.map((item) => item.subject_id)),
          ];

          const configs = (configsResponse.data || []) as Row[];

          const matchingConfigs = configs
            .filter(
              (item) =>
                (item.term_id === null ||
                  item.term_id === activeSubmission!.term_id) &&
                (item.class_id === null ||
                  item.class_id === activeSubmission!.class_id) &&
                (item.class_category_id === null ||
                  item.class_category_id === selectedClass?.category_id)
            )
            .sort((a, b) => {
              const specificity = (item: Row) =>
                (item.term_id ? 4 : 0) +
                (item.class_id ? 2 : 0) +
                (item.class_category_id ? 1 : 0);

              return (
                specificity(b) - specificity(a) ||
                Number(b.version_number || 0) -
                  Number(a.version_number || 0)
              );
            });

          const configuration = matchingConfigs[0] || null;

          if (!configuration) {
            scoreEntryMessage =
              "No active assessment configuration was found for this class, session and term. Ask the School Admin to activate the appropriate assessment configuration.";
          } else if (studentIds.length === 0) {
            scoreEntryMessage =
              "There are no active student enrolments for this class arm in the selected academic period.";
          } else if (subjectIds.length === 0) {
            scoreEntryMessage =
              "No subjects have been allocated to this class or class arm for the selected session.";
          } else {
            const [
              studentsResponse,
              subjectsResponse,
              componentsResponse,
              assessmentsResponse,
              resultsResponse,
            ] = await Promise.all([
              supabase
                .from("students")
                .select(
                  "id, admission_number, first_name, middle_name, last_name"
                )
                .eq("school_id", schoolId)
                .in("id", studentIds)
                .order("last_name"),

              supabase
                .from("subjects")
                .select("id, name, code")
                .eq("school_id", schoolId)
                .in("id", subjectIds)
                .order("name"),

              supabase
                .from("assessment_weight_configuration_items")
                .select(
                  "id, assessment_type_id, component_name_snapshot, maximum_score, weight_percentage, display_order, is_active"
                )
                .eq("configuration_id", configuration.id)
                .eq("school_id", schoolId)
                .eq("is_active", true)
                .order("display_order"),

              supabase
                .from("term_student_assessments")
                .select(
                  "id, submission_id, student_id, subject_id, assessment_type_id, score, maximum_score, weight_percentage, remarks"
                )
                .eq("school_id", schoolId)
                .eq("submission_id", activeSubmission.id),

              supabase
                .from("term_student_results")
                .select(
                  "id, student_id, subject_id, total_score, grade, remarks, calculated_at"
                )
                .eq("school_id", schoolId)
                .eq("submission_id", activeSubmission.id),
            ]);

            const componentRows = (componentsResponse.data || []) as Row[];

            if (componentRows.length === 0) {
              scoreEntryMessage =
                "The active assessment configuration has no active score components.";
            } else {
              scoreEntry = {
                submission: activeSubmission,
                students: (studentsResponse.data || []) as Row[],
                subjects: (subjectsResponse.data || []) as Row[],
                components: componentRows,
                assessments: (assessmentsResponse.data || []) as Row[],
                results: (resultsResponse.data || []) as Row[],
                configuration,
              };
            }
          }
        }
      }
    }
  }

  const selectedSubject =
    scoreEntry?.subjects.find(
      (subject) => subject.id === params.subject
    ) ||
    scoreEntry?.subjects[0] ||
    null;

  const draftCount = submissions.filter(
    (item) => item.status === "draft"
  ).length;

  const submittedCount = submissions.filter(
    (item) => item.status === "submitted"
  ).length;

  const returnedCount = submissions.filter(
    (item) => item.status === "returned"
  ).length;

  const sectionUrl = (
    section: string,
    submissionId?: string,
    target?: Row
  ) => {
    const query = new URLSearchParams();

    if (selectedSession) query.set("session", selectedSession.id);
    if (selectedTerm) query.set("term", selectedTerm.id);

    query.set("section", section);

    if (submissionId) query.set("submission", submissionId);

    if (target?.class_id) query.set("class_id", target.class_id);

    if (target?.class_arm_id) {
      query.set("class_arm_id", target.class_arm_id);
    }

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

          {params.class_id && (
            <input
              type="hidden"
              name="class_id"
              value={params.class_id}
            />
          )}

          {params.class_arm_id && (
            <input
              type="hidden"
              name="class_arm_id"
              value={params.class_arm_id}
            />
          )}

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
        <div
          className={
            isTeacher
              ? "grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]"
              : "space-y-5"
          }
        >
          {isTeacher && (
            <aside className="rounded-2xl border border-line bg-white p-3 shadow-soft lg:sticky lg:top-5">
              <div className="mb-3 border-b border-line px-3 pb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Teacher Workspace
                </p>
                <h2 className="mt-1 text-base font-semibold text-slate-900">
                  Results Console
                </h2>
              </div>

              <nav className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                {teacherSections.map((section) => (
                  <Link
                    key={section.id}
                    href={sectionUrl(section.id)}
                    aria-current={
                      selectedSection === section.id ? "page" : undefined
                    }
                    className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                      selectedSection === section.id
                        ? "border-brand bg-brand/5 text-brand"
                        : "border-transparent text-slate-600 hover:border-line hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        selectedSection === section.id
                          ? "bg-brand text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {section.number}
                    </span>

                    <span className="text-sm font-semibold leading-5">
                      {section.label}
                    </span>
                  </Link>
                ))}
              </nav>
            </aside>
          )}

          <main className="min-w-0 space-y-5">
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
                        { label: "Draft submissions", value: draftCount },
                        {
                          label: "Submitted / returned",
                          value: `${submittedCount} / ${returnedCount}`,
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl border border-line bg-white p-5 shadow-soft"
                        >
                          <p className="text-sm text-slate-500">
                            {item.label}
                          </p>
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
                  <section className="space-y-5">
                    {scoreEntryMessage && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                        {scoreEntryMessage}
                      </div>
                    )}

                    {scoreTargets.length > 1 && (
                      <div className="rounded-xl border border-line bg-white p-4 shadow-soft">
                        <form method="GET" className="space-y-3">
                          <input
                            type="hidden"
                            name="session"
                            value={selectedSession.id}
                          />
                          <input
                            type="hidden"
                            name="term"
                            value={selectedTerm.id}
                          />
                          <input
                            type="hidden"
                            name="section"
                            value="add-scores"
                          />

                          <label className="block">
                            <span className="mb-2 block text-sm font-semibold text-slate-700">
                              Select your Form Teacher class
                            </span>

                            <select
                              name="class_target"
                              defaultValue={
                                selectedScoreTarget
                                  ? `${selectedScoreTarget.class_id}|${selectedScoreTarget.class_arm_id || ""}`
                                  : ""
                              }
                              className="w-full rounded-lg border border-line bg-white px-3 py-3 text-sm"
                            >
                              {scoreTargets.map((target, index) => (
                                <option
                                  key={`${target.class_id}-${target.class_arm_id || "none"}-${index}`}
                                  value={`${target.class_id}|${target.class_arm_id || ""}`}
                                >
                                  {target.class_name} — {target.arm_name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <button
                            type="submit"
                            className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                          >
                            Load class scoresheet
                          </button>
                        </form>
                      </div>
                    )}

                    {scoreEntry && (
                      <div className="space-y-5">
                        <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h2 className="text-xl font-semibold text-slate-900">
                                Add Scores
                              </h2>
                              <p className="mt-1 text-sm text-slate-500">
                                {getClassName(scoreEntry.submission.class_id)} ·{" "}
                                {getArmName(scoreEntry.submission.class_arm_id)}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {selectedSession.name} · {selectedTerm.name}
                              </p>
                            </div>
                            <Status value={scoreEntry.submission.status} />
                          </div>

                          <div className="mt-5 grid gap-3 sm:grid-cols-3">
                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Students
                              </p>
                              <p className="mt-1 text-xl font-semibold">
                                {scoreEntry.students.length}
                              </p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Subjects
                              </p>
                              <p className="mt-1 text-xl font-semibold">
                                {scoreEntry.subjects.length}
                              </p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Score components
                              </p>
                              <p className="mt-1 text-xl font-semibold">
                                {scoreEntry.components.length}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                            Assessment configuration:{" "}
                            {scoreEntry.configuration?.configuration_name}. Each
                            score is automatically validated against its
                            configured maximum and weighting.
                          </div>
                        </div>

                        <div className="rounded-xl border border-line bg-white p-4 shadow-soft">
                          <form method="GET" className="space-y-3">
                            <input
                              type="hidden"
                              name="session"
                              value={selectedSession.id}
                            />
                            <input
                              type="hidden"
                              name="term"
                              value={selectedTerm.id}
                            />
                            <input
                              type="hidden"
                              name="section"
                              value="add-scores"
                            />
                            <input
                              type="hidden"
                              name="submission"
                              value={scoreEntry.submission.id}
                            />
                            <input
                              type="hidden"
                              name="class_id"
                              value={scoreEntry.submission.class_id}
                            />
                            <input
                              type="hidden"
                              name="class_arm_id"
                              value={scoreEntry.submission.class_arm_id || ""}
                            />

                            <label className="block">
                              <span className="mb-2 block text-sm font-semibold text-slate-700">
                                Select subject
                              </span>

                              <select
                                name="subject"
                                defaultValue={selectedSubject?.id || ""}
                                className="w-full rounded-lg border border-line bg-white px-3 py-3 text-sm"
                              >
                                {scoreEntry.subjects.map((subject) => (
                                  <option
                                    key={subject.id}
                                    value={subject.id}
                                  >
                                    {subject.name}
                                    {subject.code
                                      ? ` (${subject.code})`
                                      : ""}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <button
                              type="submit"
                              className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                            >
                              Load subject
                            </button>
                          </form>
                        </div>

                        {selectedSubject && (
                          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
                            <div className="border-b border-line p-5">
                              <h3 className="font-semibold text-slate-900">
                                {selectedSubject.name}
                                {selectedSubject.code
                                  ? ` (${selectedSubject.code})`
                                  : ""}
                              </h3>

                              <p className="mt-1 text-xs text-slate-500">
                                Enter the assessment scores for each student.
                                Scores are validated against the active
                                assessment configuration.
                              </p>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[1000px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs text-slate-500">
                                  <tr>
                                    <th className="px-4 py-3">SN</th>
                                    <th className="px-4 py-3">
                                      Student Name
                                    </th>
                                    <th className="px-4 py-3">Portal ID</th>

                                    {scoreEntry.components.map((component) => (
                                      <th
                                        key={component.id}
                                        className="px-4 py-3"
                                      >
                                        <div className="font-semibold text-slate-700">
                                          {component.component_name_snapshot}
                                        </div>
                                        <div className="mt-1 font-normal">
                                          Max: {component.maximum_score}
                                        </div>
                                      </th>
                                    ))}
                                  </tr>
                                </thead>

                                <tbody className="divide-y divide-line">
                                  {scoreEntry.students.map(
                                    (student, index) => (
                                      <tr key={student.id}>
                                        <td className="px-4 py-4 font-medium text-slate-500">
                                          {index + 1}
                                        </td>

                                        <td className="px-4 py-4">
                                          <div className="font-medium text-slate-800">
                                            {student.last_name}{" "}
                                            {student.first_name}{" "}
                                            {student.middle_name || ""}
                                          </div>
                                        </td>

                                        <td className="px-4 py-4 text-xs font-medium text-slate-600">
                                          {student.admission_number || "—"}
                                        </td>

                                        {scoreEntry.components.map(
                                          (component) => {
                                            const saved =
                                              scoreEntry!.assessments.find(
                                                (item) =>
                                                  item.student_id ===
                                                    student.id &&
                                                  item.subject_id ===
                                                    selectedSubject.id &&
                                                  item.assessment_type_id ===
                                                    component.assessment_type_id
                                              );

                                            return (
                                              <td
                                                key={component.id}
                                                className="px-4 py-4 align-top"
                                              >
                                                <form
                                                  action={saveScore}
                                                  className="min-w-[150px] space-y-2"
                                                >
                                                  <input
                                                    type="hidden"
                                                    name="submission_id"
                                                    value={
                                                      scoreEntry!.submission.id
                                                    }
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

                                                  <input
                                                    type="hidden"
                                                    name="class_id"
                                                    value={
                                                      scoreEntry!.submission
                                                        .class_id
                                                    }
                                                  />

                                                  <input
                                                    type="hidden"
                                                    name="class_arm_id"
                                                    value={
                                                      scoreEntry!.submission
                                                        .class_arm_id || ""
                                                    }
                                                  />

                                                  <input
                                                    type="hidden"
                                                    name="student_id"
                                                    value={student.id}
                                                  />

                                                  <input
                                                    type="hidden"
                                                    name="subject_id"
                                                    value={selectedSubject.id}
                                                  />

                                                  <input
                                                    type="hidden"
                                                    name="assessment_type_id"
                                                    value={
                                                      component.assessment_type_id
                                                    }
                                                  />

                                                  <input
                                                    type="number"
                                                    name="score"
                                                    min="0"
                                                    max={component.maximum_score}
                                                    step="0.01"
                                                    required
                                                    defaultValue={
                                                      saved?.score ?? ""
                                                    }
                                                    placeholder={`Max ${component.maximum_score}`}
                                                    className="w-full rounded-lg border border-line px-2.5 py-2 text-sm"
                                                  />

                                                  <input
                                                    type="text"
                                                    name="remarks"
                                                    defaultValue={
                                                      saved?.remarks || ""
                                                    }
                                                    placeholder="Optional remark"
                                                    className="w-full rounded-lg border border-line px-2.5 py-2 text-xs"
                                                  />

                                                  <button
                                                    type="submit"
                                                    className="w-full rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                                                  >
                                                    Save score
                                                  </button>
                                                </form>
                                              </td>
                                            );
                                          }
                                        )}
                                      </tr>
                                    )
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </section>
                        )}

                        <div className="flex flex-wrap gap-3">
                          <Link
                            href={sectionUrl(
                              "submit",
                              scoreEntry.submission.id
                            )}
                            className="rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
                          >
                            Back to Submit Results
                          </Link>
                          <Link
                            href={sectionUrl(
                              "preview",
                              scoreEntry.submission.id
                            )}
                            className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white"
                          >
                            Preview Result
                          </Link>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {selectedSection === "spreadsheet" && (
                  <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                    <h2 className="text-lg font-semibold text-slate-900">
                      Subjects Spreadsheet
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      The spreadsheet view will provide a consolidated
                      student-by-subject score-entry layout. Individual
                      component score entry is available in Add Scores.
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
                      These ratings remain optional. Missing ratings will never
                      prevent score calculation, result preview, submission or
                      publication.
                    </div>
                  </section>
                )}

                {selectedSection === "preview" && (
                  <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                    <h2 className="text-lg font-semibold text-slate-900">
                      Preview Result
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      A full class result preview, including calculated totals,
                      grades and positions, will be connected separately.
                    </p>
                    {params.submission && (
                      <Link
                        href={sectionUrl("add-scores", params.submission)}
                        className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white"
                      >
                        Return to Add Scores
                      </Link>
                    )}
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
                          You need a Form Teacher assignment to create and
                          submit class results.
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

                                          {(submission?.status === "draft" ||
                                            submission?.status === "returned") && (
                                            <Link
                                              href={sectionUrl(
                                                "add-scores",
                                                submission.id,
                                                {
                                                  class_id: assignment.class_id,
                                                  class_arm_id: armId,
                                                }
                                              )}
                                              className="rounded-lg border border-line bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                              {submission.status === "returned"
                                                ? "Correct returned results"
                                                : "Open score entry"}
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
          </main>
        </div>
      )}
    </div>
  );
}
