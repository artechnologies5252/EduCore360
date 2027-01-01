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
  BookOpen,
  ClipboardList,
  Trash2,
  CalendarDays,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import {
  createTeacherLoginAccount,
  registerTeacherWithLoginAccount,
} from "@/app/dashboard/teachers/actions";

type TeacherStatus = "active" | "inactive" | "suspended" | "retired";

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

type TeacherCredentials = {
  teacherName: string;
  loginId: string;
  temporaryPassword: string;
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

type AcademicSession = {
  id: string;
  name: string;
  is_current: boolean;
  status: string;
};

type SchoolClass = {
  id: string;
  name: string;
  level: string | null;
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

type ClassSubjectAllocation = {
  id: string;
  school_id: string;
  class_id: string;
  class_arm_id: string | null;
  subject_id: string;
  session_id: string;
  allocation_type: string;
};

type SubjectAssignment = {
  id: string;
  school_id: string;
  teacher_id: string;
  class_id: string;
  class_arm_id: string | null;
  subject_id: string;
  session_id: string;
  created_at: string;
};

type FormTeacherAssignment = {
  id: string;
  school_id: string;
  teacher_id: string;
  class_id: string;
  class_arm_id: string | null;
  session_id: string;
  created_at: string;
};

type AssignmentForm = {
  teacher_id: string;
  class_id: string;
  class_arm_id: string;
  subject_id: string;
  session_id: string;
};

type FormTeacherForm = {
  teacher_id: string;
  class_id: string;
  class_arm_id: string;
  session_id: string;
};

type Tab = "directory" | "subject" | "form";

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

const emptyAssignmentForm = (): AssignmentForm => ({
  teacher_id: "",
  class_id: "",
  class_arm_id: "",
  subject_id: "",
  session_id: "",
});

const emptyFormTeacherForm = (): FormTeacherForm => ({
  teacher_id: "",
  class_id: "",
  class_arm_id: "",
  session_id: "",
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

  const [activeTab, setActiveTab] = useState<Tab>("directory");

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classArms, setClassArms] = useState<ClassArm[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classSubjectAllocations, setClassSubjectAllocations] = useState<
    ClassSubjectAllocation[]
  >([]);

  const [subjectAssignments, setSubjectAssignments] = useState<
    SubjectAssignment[]
  >([]);

  const [formTeacherAssignments, setFormTeacherAssignments] = useState<
    FormTeacherAssignment[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [creatingAccountId, setCreatingAccountId] = useState("");
  const [teacherCredentials, setTeacherCredentials] =
    useState<TeacherCredentials | null>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);

  const [form, setForm] = useState<TeacherForm>(emptyTeacherForm);

  const [assignmentForm, setAssignmentForm] = useState<AssignmentForm>(
    emptyAssignmentForm
  );

  const [editingSubjectAssignment, setEditingSubjectAssignment] =
    useState<SubjectAssignment | null>(null);

  const [formTeacherForm, setFormTeacherForm] = useState<FormTeacherForm>(
    emptyFormTeacherForm
  );

  const [editingFormTeacher, setEditingFormTeacher] =
    useState<FormTeacherAssignment | null>(null);

  const loadTeachers = useCallback(async () => {
    if (!schoolId) {
      setTeachers([]);
      return;
    }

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
      throw new Error(`Unable to load teacher records: ${loadError.message}`);
    }

    setTeachers((data ?? []) as Teacher[]);
  }, [schoolId, supabase]);

  const loadReferenceData = useCallback(async () => {
    if (!schoolId) return;

    const [
      sessionResult,
      classResult,
      armResult,
      subjectResult,
      allocationResult,
    ] = await Promise.all([
      supabase
        .from("academic_sessions")
        .select("id, name, is_current, status")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),

      supabase
        .from("classes")
        .select("id, name, level")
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

      supabase
        .from("class_subjects")
        .select(
          "id, school_id, class_id, class_arm_id, subject_id, session_id, allocation_type"
        )
        .eq("school_id", schoolId),
    ]);

    const referenceError =
      sessionResult.error ||
      classResult.error ||
      armResult.error ||
      subjectResult.error ||
      allocationResult.error;

    if (referenceError) {
      throw new Error(
        `Unable to load assignment options: ${referenceError.message}`
      );
    }

    setSessions((sessionResult.data ?? []) as AcademicSession[]);
    setClasses((classResult.data ?? []) as SchoolClass[]);
    setClassArms((armResult.data ?? []) as ClassArm[]);
    setSubjects((subjectResult.data ?? []) as Subject[]);
    setClassSubjectAllocations(
      (allocationResult.data ?? []) as ClassSubjectAllocation[]
    );
  }, [schoolId, supabase]);

  const loadAssignments = useCallback(async () => {
    if (!schoolId) return;

    setLoadingAssignments(true);

    try {
      const [subjectResult, formResult] = await Promise.all([
        supabase
          .from("teacher_assignments")
          .select(
            "id, school_id, teacher_id, class_id, class_arm_id, subject_id, session_id, created_at"
          )
          .eq("school_id", schoolId)
          .order("created_at", { ascending: false }),

        supabase
          .from("form_teacher_assignments")
          .select(
            "id, school_id, teacher_id, class_id, class_arm_id, session_id, created_at"
          )
          .eq("school_id", schoolId)
          .order("created_at", { ascending: false }),
      ]);

      if (subjectResult.error) {
        throw new Error(
          `Unable to load Subject Teacher assignments: ${subjectResult.error.message}`
        );
      }

      if (formResult.error) {
        throw new Error(
          `Unable to load Form Teacher assignments: ${formResult.error.message}`
        );
      }

      setSubjectAssignments(
        (subjectResult.data ?? []) as SubjectAssignment[]
      );

      setFormTeacherAssignments(
        (formResult.data ?? []) as FormTeacherAssignment[]
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load teacher assignments."
      );
    } finally {
      setLoadingAssignments(false);
    }
  }, [schoolId, supabase]);

  const loadAll = useCallback(async () => {
    if (!schoolId) {
      setTeachers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      await Promise.all([
        loadTeachers(),
        loadReferenceData(),
        loadAssignments(),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Teachers workspace."
      );
    } finally {
      setLoading(false);
    }
  }, [
    schoolId,
    loadTeachers,
    loadReferenceData,
    loadAssignments,
  ]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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
      teacher.status === "suspended" || teacher.status === "retired"
  ).length;

  const activeTeachers = teachers.filter(
    (teacher) => teacher.status === "active"
  );

  const currentSessions = sessions.filter(
    (session) => session.is_current
  );

  const availableSessions = sessions;

  const armsForClass = (classId: string) =>
    classArms.filter((arm) => arm.class_id === classId);

  const allocatedSubjectsForAssignment = useMemo(() => {
    const { class_id, class_arm_id, session_id } = assignmentForm;

    if (!class_id || !session_id) return [];

    const allocatedSubjectIds = new Set(
      classSubjectAllocations
        .filter((allocation) => {
          if (
            allocation.class_id !== class_id ||
            allocation.session_id !== session_id
          ) {
            return false;
          }

          if (allocation.class_arm_id === null) return true;

          return Boolean(
            class_arm_id && allocation.class_arm_id === class_arm_id
          );
        })
        .map((allocation) => allocation.subject_id)
    );

    return subjects.filter((subject) => allocatedSubjectIds.has(subject.id));
  }, [
    assignmentForm.class_id,
    assignmentForm.class_arm_id,
    assignmentForm.session_id,
    classSubjectAllocations,
    subjects,
  ]);

  const teacherById = (id: string) =>
    teachers.find((teacher) => teacher.id === id);

  const classById = (id: string) =>
    classes.find((schoolClass) => schoolClass.id === id);

  const armById = (id: string | null) =>
    id ? classArms.find((arm) => arm.id === id) : null;

  const subjectById = (id: string) =>
    subjects.find((subject) => subject.id === id);

  const sessionById = (id: string) =>
    sessions.find((session) => session.id === id);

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

  async function handleCreateTeacherAccount(teacher: Teacher) {
    if (!canManage || teacher.user_id || teacher.status !== "active") return;

    const confirmed = window.confirm(
      `Create a login account for ${teacherName(teacher)}?\\n\\nTheir Employee Number (${teacher.employee_number}) will be their login ID.`
    );

    if (!confirmed) return;

    setCreatingAccountId(teacher.id);
    setError("");
    setNotice("");
    setTeacherCredentials(null);

    try {
      const result = await createTeacherLoginAccount(teacher.id);

      if (!result.success) {
        setError(result.message);
        return;
      }

      if (!result.loginId || !result.temporaryPassword) {
        setError(
          "The account was created, but the temporary login credentials were not returned. Contact the system administrator before sharing login details."
        );
        await loadTeachers();
        return;
      }

      setTeacherCredentials({
        teacherName: teacherName(teacher),
        loginId: result.loginId,
        temporaryPassword: result.temporaryPassword,
      });

      setNotice(result.message);
      await loadTeachers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the teacher login account."
      );
    } finally {
      setCreatingAccountId("");
    }
  }

 
async function saveTeacher(event: FormEvent<HTMLFormElement>) {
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
  setTeacherCredentials(null);

  try {
    if (editing) {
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

      const { error: updateError } = await supabase
        .from("teachers")
        .update(payload)
        .eq("id", editing.id)
        .eq("school_id", schoolId);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setNotice(
        `Teacher record updated successfully. Employee number: ${editing.employee_number}`
      );
    } else {
      const result = await registerTeacherWithLoginAccount({
        first_name: firstName,
        last_name: lastName,
        middle_name: form.middle_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        qualification: form.qualification.trim(),
        specialization: form.specialization.trim(),
        employment_date: form.employment_date,
        status: form.status,
      });

      if (!result.success) {
        setError(result.message);
        return;
      }

      if (!result.loginId || !result.temporaryPassword) {
        setError(
          "Teacher registration succeeded, but the login credentials could not be retrieved. Contact the system administrator before sharing login details."
        );

        await loadTeachers();
        setModalOpen(false);
        return;
      }

      setTeacherCredentials({
        teacherName: [
          firstName,
          form.middle_name.trim(),
          lastName,
        ]
          .filter(Boolean)
          .join(" "),
        loginId: result.loginId,
        temporaryPassword: result.temporaryPassword,
      });

      setNotice(
        "Teacher registered successfully. The login account has also been created and linked."
      );
    }

    setModalOpen(false);
    await loadTeachers();
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "An unexpected error occurred while saving the teacher record."
    );
  } finally {
    setSaving(false);
  }
}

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
      async function saveTeacher(event: FormEvent<HTMLFormElement>) {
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
          "The teacher was saved, but the generated employee number could not be retrieved. Please refresh the directory."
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

  function startSubjectAssignment(assignment?: SubjectAssignment) {
    setError("");
    setNotice("");

    if (assignment) {
      setEditingSubjectAssignment(assignment);

      setAssignmentForm({
        teacher_id: assignment.teacher_id,
        class_id: assignment.class_id,
        class_arm_id: assignment.class_arm_id ?? "",
        subject_id: assignment.subject_id,
        session_id: assignment.session_id,
      });
    } else {
      setEditingSubjectAssignment(null);

      setAssignmentForm({
        ...emptyAssignmentForm(),
        session_id:
          currentSessions[0]?.id ?? sessions[0]?.id ?? "",
      });
    }
  }

  function startFormTeacherAssignment(
    assignment?: FormTeacherAssignment
  ) {
    setError("");
    setNotice("");

    if (assignment) {
      setEditingFormTeacher(assignment);

      setFormTeacherForm({
        teacher_id: assignment.teacher_id,
        class_id: assignment.class_id,
        class_arm_id: assignment.class_arm_id ?? "",
        session_id: assignment.session_id,
      });
    } else {
      setEditingFormTeacher(null);

      setFormTeacherForm({
        ...emptyFormTeacherForm(),
        session_id:
          currentSessions[0]?.id ?? sessions[0]?.id ?? "",
      });
    }
  }

  function cancelSubjectAssignment() {
    setEditingSubjectAssignment(null);
    setAssignmentForm(emptyAssignmentForm());
    setError("");
  }

  function cancelFormTeacherAssignment() {
    setEditingFormTeacher(null);
    setFormTeacherForm(emptyFormTeacherForm());
    setError("");
  }

  async function saveSubjectAssignment(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    const {
      teacher_id,
      class_id,
      class_arm_id,
      subject_id,
      session_id,
    } = assignmentForm;

    if (
      !teacher_id ||
      !class_id ||
      !subject_id ||
      !session_id
    ) {
      setError("Complete all required Subject Teacher assignment fields.");
      return;
    }

    const { data: matchingAllocations, error: allocationCheckError } =
      await supabase
        .from("class_subjects")
        .select("id, class_arm_id")
        .eq("school_id", schoolId)
        .eq("class_id", class_id)
        .eq("subject_id", subject_id)
        .eq("session_id", session_id)
        .limit(100);

    if (allocationCheckError) {
      setError(
        `Unable to verify the class subject allocation: ${allocationCheckError.message}`
      );
      return;
    }

    const isAllocated = (matchingAllocations ?? []).some((allocation) =>
      allocation.class_arm_id === null
        ? true
        : Boolean(class_arm_id && allocation.class_arm_id === class_arm_id)
    );

    if (!isAllocated) {
      setError(
        "This subject is not allocated to the selected class, class arm and academic session. Allocate the subject under Classes & Subjects before assigning a teacher."
      );
      return;
    }

    const duplicate = subjectAssignments.some((item) => {
      if (item.id === editingSubjectAssignment?.id) return false;

      return (
        item.teacher_id === teacher_id &&
        item.class_id === class_id &&
        item.class_arm_id === (class_arm_id || null) &&
        item.subject_id === subject_id &&
        item.session_id === session_id
      );
    });

    if (duplicate) {
      setError(
        "This teacher already has this subject assignment for the selected class, arm and academic session."
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      school_id: schoolId,
      teacher_id,
      class_id,
      class_arm_id: class_arm_id || null,
      subject_id,
      session_id,
    };

    const result = editingSubjectAssignment
      ? await supabase
          .from("teacher_assignments")
          .update(payload)
          .eq("id", editingSubjectAssignment.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("teacher_assignments")
          .insert(payload);

    if (result.error) {
      setError(
        `Unable to save Subject Teacher assignment: ${result.error.message}`
      );
      setSaving(false);
      return;
    }

    setNotice(
      editingSubjectAssignment
        ? "Subject Teacher assignment updated successfully."
        : "Subject Teacher assignment created successfully."
    );

    cancelSubjectAssignment();
    await loadAssignments();
    setSaving(false);
  }

  async function saveFormTeacherAssignment(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setNotice("");

    if (!schoolId || !canManage) {
      setError(
        "You do not have permission to manage Form Teacher assignments."
      );
      return;
    }

    const {
      teacher_id,
      class_id,
      class_arm_id,
      session_id,
    } = formTeacherForm;

    if (!teacher_id || !class_id || !session_id) {
      setError("Complete all required Form Teacher assignment fields.");
      return;
    }

    setSaving(true);

    try {
      let conflictQuery = supabase
        .from("form_teacher_assignments")
        .select("id, class_arm_id")
        .eq("school_id", schoolId)
        .eq("class_id", class_id)
        .eq("session_id", session_id);

      if (editingFormTeacher) {
        conflictQuery = conflictQuery.neq(
          "id",
          editingFormTeacher.id
        );
      }

      const {
        data: existingAssignments,
        error: conflictCheckError,
      } = await conflictQuery;

      if (conflictCheckError) {
        throw new Error(
          `Unable to verify existing Form Teacher assignments: ${conflictCheckError.message}`
        );
      }

      const conflictingAssignment = (
        existingAssignments ?? []
      ).find((existing) => {
        if (!class_arm_id) return true;

        if (!existing.class_arm_id) return true;

        return existing.class_arm_id === class_arm_id;
      });

      if (conflictingAssignment) {
        const selectedClass = classById(class_id);
        const selectedArm = armById(class_arm_id || null);
        const existingArm = armById(
          conflictingAssignment.class_arm_id
        );

        const className = selectedClass?.name ?? "Selected class";

        let message: string;

        if (!class_arm_id) {
          message = `${className} already has a Form Teacher assignment for ${
            existingArm
              ? `Arm ${existingArm.name}`
              : "the entire class"
          } in this academic session. Remove the existing assignment before assigning a Form Teacher to the entire class.`;
        } else if (!conflictingAssignment.class_arm_id) {
          message = `${className} already has an entire-class Form Teacher assignment for this academic session. Remove that assignment before assigning a Form Teacher to Arm ${selectedArm?.name ?? "selected"}.`;
        } else {
          message = `${className} Arm ${selectedArm?.name ?? "selected"} already has a Form Teacher assigned for this academic session. Remove the existing assignment before proceeding.`;
        }

        setError(message);
        return;
      }

      const payload = {
        school_id: schoolId,
        teacher_id,
        class_id,
        class_arm_id: class_arm_id || null,
        session_id,
      };

      const result = editingFormTeacher
        ? await supabase
            .from("form_teacher_assignments")
            .update(payload)
            .eq("id", editingFormTeacher.id)
            .eq("school_id", schoolId)
        : await supabase
            .from("form_teacher_assignments")
            .insert(payload);

      if (result.error) {
        throw new Error(
          `Unable to save Form Teacher assignment: ${result.error.message}`
        );
      }

      setNotice(
        editingFormTeacher
          ? "Form Teacher assignment updated successfully."
          : "Form Teacher assignment created successfully."
      );

      cancelFormTeacherAssignment();

      await loadAssignments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while saving the Form Teacher assignment."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteSubjectAssignment(
    assignment: SubjectAssignment
  ) {
    if (!schoolId || !canManage) return;

    const teacher = teacherById(assignment.teacher_id);

    const confirmed = window.confirm(
      `Remove the Subject Teacher assignment for ${teacher ? teacherName(teacher) : "this teacher"}?`
    );

    if (!confirmed) return;

    setDeletingId(assignment.id);
    setError("");
    setNotice("");

    const { error: deleteError } = await supabase
      .from("teacher_assignments")
      .delete()
      .eq("id", assignment.id)
      .eq("school_id", schoolId);

    if (deleteError) {
      setError(
        `Unable to remove Subject Teacher assignment: ${deleteError.message}`
      );
      setDeletingId("");
      return;
    }

    setNotice("Subject Teacher assignment removed successfully.");
    await loadAssignments();
    setDeletingId("");
  }

  async function deleteFormTeacherAssignment(
    assignment: FormTeacherAssignment
  ) {
    if (!schoolId || !canManage) return;

    const teacher = teacherById(assignment.teacher_id);

    const confirmed = window.confirm(
      `Remove the Form Teacher assignment for ${teacher ? teacherName(teacher) : "this teacher"}?`
    );

    if (!confirmed) return;

    setDeletingId(assignment.id);
    setError("");
    setNotice("");

    const { error: deleteError } = await supabase
      .from("form_teacher_assignments")
      .delete()
      .eq("id", assignment.id)
      .eq("school_id", schoolId);

    if (deleteError) {
      setError(
        `Unable to remove Form Teacher assignment: ${deleteError.message}`
      );
      setDeletingId("");
      return;
    }

    setNotice("Form Teacher assignment removed successfully.");
    await loadAssignments();
    setDeletingId("");
  }

  if (!schoolId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle size={18} />
          School profile required
        </div>

        <p className="mt-2">
          Your signed-in account does not currently have a school_id in
          user_profiles. Teacher records cannot be loaded until the
          account is linked to a school.
        </p>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    {
      id: "directory",
      label: "Teacher Directory",
      icon: <Users size={16} />,
    },
    {
      id: "subject",
      label: "Subject Teachers",
      icon: <BookOpen size={16} />,
    },
    {
      id: "form",
      label: "Form Teachers",
      icon: <ClipboardList size={16} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand">
            EduCore360 workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Teachers
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Manage teacher profiles, teaching responsibilities and
            class assignments.
          </p>
        </div>

        {activeTab === "directory" && canManage && (
          <button
            type="button"
            onClick={openNewTeacher}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Plus size={18} />
            Register teacher
          </button>
        )}

        {activeTab === "subject" && canManage && (
          <button
            type="button"
            onClick={() => startSubjectAssignment()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Plus size={18} />
            Assign subject teacher
          </button>
        )}

        {activeTab === "form" && canManage && (
          <button
            type="button"
            onClick={() => startFormTeacherAssignment()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <Plus size={18} />
            Assign form teacher
          </button>
        )}
      </div>

      {error && (
        <Notice type="error" message={error} />
      )}

      {notice && (
        <Notice
          type="success"
          message={notice}
          onClose={() => setNotice("")}
        />
      )}

      {teacherCredentials && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <Check size={20} className="mt-0.5 shrink-0 text-emerald-700" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-emerald-900">
                Teacher login account created
              </h2>
              <p className="mt-1 text-sm text-emerald-800">
                Share these credentials securely with {teacherCredentials.teacherName}.
                The temporary password will only be displayed here once.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <p className="text-xs font-medium text-muted">Employee Number / Login ID</p>
                  <p className="mt-1 break-all font-semibold text-foreground">
                    {teacherCredentials.loginId}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <p className="text-xs font-medium text-muted">Temporary password</p>
                  <p className="mt-1 break-all font-mono font-semibold text-foreground">
                    {teacherCredentials.temporaryPassword}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-emerald-800">
                  Keep these details private. Do not send them in a public group.
                </p>
                <button
                  type="button"
                  onClick={() => setTeacherCredentials(null)}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Close credentials
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2 border-b border-line">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setError("");
              setNotice("");
              cancelSubjectAssignment();
              cancelFormTeacherAssignment();
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === tab.id
                ? "border-brand text-brand"
                : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-white p-12 text-sm text-muted">
          <Loader2 size={18} className="animate-spin" />
          Loading Teachers workspace...
        </div>
      ) : (
        <>
          {activeTab === "directory" && (
            <>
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

                {filteredTeachers.length === 0 ? (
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
                          <th className="px-5 py-3 font-semibold">Teacher</th>
                          <th className="px-5 py-3 font-semibold">Employee number</th>
                          <th className="px-5 py-3 font-semibold">Contact</th>
                          <th className="px-5 py-3 font-semibold">Qualification</th>
                          <th className="px-5 py-3 font-semibold">Specialization</th>
                          <th className="px-5 py-3 font-semibold">Employment status</th>
                          <th className="px-5 py-3 font-semibold">Employment date</th>
                          <th className="px-5 py-3 text-right font-semibold">Actions</th>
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
                              {teacher.phone && <p>{teacher.phone}</p>}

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
                                <div className="flex flex-wrap justify-end gap-2">
                                  {!teacher.user_id && teacher.status === "active" && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCreateTeacherAccount(teacher)}
                                      disabled={creatingAccountId === teacher.id}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                                    >
                                      {creatingAccountId === teacher.id ? (
                                        <Loader2 size={14} className="animate-spin" />
                                      ) : (
                                        <UserCheck size={14} />
                                      )}
                                      {creatingAccountId === teacher.id
                                        ? "Creating..."
                                        : "Create login"}
                                    </button>
                                  )}

                                  {teacher.user_id && (
                                    <span className="inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                                      Account linked
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => openEditTeacher(teacher)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                                  >
                                    <Edit2 size={14} />
                                    Edit
                                  </button>
                                </div>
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
            </>
          )}

          {activeTab === "subject" && (
            <section className="space-y-5">
              <div className="rounded-2xl border border-line bg-white p-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-emerald-50 p-3 text-brand">
                    <BookOpen size={21} />
                  </div>

                  <div>
                    <h2 className="font-semibold">
                      Subject Teacher assignments
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-muted">
                      Allocate teachers to subjects, classes, optional class
                      arms and academic sessions. A teacher may be assigned
                      to multiple subjects and classes.
                    </p>
                  </div>
                </div>
              </div>

              {editingSubjectAssignment !== null || (
                assignmentForm.teacher_id !== "" ||
                assignmentForm.class_id !== "" ||
                assignmentForm.subject_id !== "" ||
                assignmentForm.session_id !== ""
              ) ? (
                <AssignmentPanel
                  title={
                    editingSubjectAssignment
                      ? "Edit Subject Teacher assignment"
                      : "New Subject Teacher assignment"
                  }
                  onSubmit={saveSubjectAssignment}
                  onCancel={cancelSubjectAssignment}
                  saving={saving}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Teacher" required>
                      <select
                        required
                        value={assignmentForm.teacher_id}
                        onChange={(event) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            teacher_id: event.target.value,
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select teacher</option>
                        {activeTeachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {teacherName(teacher)} — {teacher.employee_number}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Academic session" required>
                      <select
                        required
                        value={assignmentForm.session_id}
                        onChange={(event) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            session_id: event.target.value,
                            subject_id: "",
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select session</option>
                        {availableSessions.map((session) => (
                          <option key={session.id} value={session.id}>
                            {session.name}
                            {session.is_current ? " (Current)" : ""}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Class" required>
                      <select
                        required
                        value={assignmentForm.class_id}
                        onChange={(event) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            class_id: event.target.value,
                            class_arm_id: "",
                            subject_id: "",
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select class</option>
                        {classes.map((schoolClass) => (
                          <option
                            key={schoolClass.id}
                            value={schoolClass.id}
                          >
                            {schoolClass.name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Class arm">
                      <select
                        value={assignmentForm.class_arm_id}
                        onChange={(event) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            class_arm_id: event.target.value,
                            subject_id: "",
                          })
                        }
                        disabled={!assignmentForm.class_id}
                        className="form-input"
                      >
                        <option value="">
                          {assignmentForm.class_id
                            ? "Entire class"
                            : "Select a class first"}
                        </option>

                        {armsForClass(assignmentForm.class_id).map((arm) => (
                          <option key={arm.id} value={arm.id}>
                            {arm.name}
                          </option>
                        ))}
                      </select>

                      <p className="mt-1 text-xs text-muted">
                        Leave blank to assign this subject teacher to the
                        entire class.
                      </p>
                    </Field>

                    <Field label="Subject" required>
                      <select
                        required
                        value={assignmentForm.subject_id}
                        onChange={(event) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            subject_id: event.target.value,
                          })
                        }
                        disabled={
                          !assignmentForm.class_id ||
                          !assignmentForm.session_id ||
                          allocatedSubjectsForAssignment.length === 0
                        }
                        className="form-input"
                      >
                        <option value="">
                          {!assignmentForm.class_id
                            ? "Select a class first"
                            : !assignmentForm.session_id
                              ? "Select an academic session first"
                              : allocatedSubjectsForAssignment.length === 0
                                ? "No subjects allocated to this class/arm"
                                : "Select subject"}
                        </option>
                        {allocatedSubjectsForAssignment.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                            {subject.code ? ` (${subject.code})` : ""}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-muted">
                        Only subjects allocated to the selected class, arm and
                        academic session are available for teacher assignment.
                      </p>
                    </Field>
                  </div>
                </AssignmentPanel>
              ) : null}

              {classes.length === 0 ||
              subjects.length === 0 ||
              sessions.length === 0 ||
              activeTeachers.length === 0 ? (
                <Notice
                  type="error"
                  message="Assignment options are incomplete. Ensure that you have registered active teachers, created classes, added subjects and configured an academic session."
                />
              ) : null}

              <AssignmentTable
                title="Subject Teacher allocation directory"
                description="Current and previous subject allocations for your school."
                loading={loadingAssignments}
                emptyMessage="No Subject Teacher assignments have been created yet."
                headers={[
                  "Teacher",
                  "Subject",
                  "Class",
                  "Class arm",
                  "Academic session",
                  "Actions",
                ]}
              >
                {subjectAssignments.map((assignment) => {
                  const teacher = teacherById(assignment.teacher_id);
                  const schoolClass = classById(assignment.class_id);
                  const arm = armById(assignment.class_arm_id);
                  const subject = subjectById(assignment.subject_id);
                  const session = sessionById(assignment.session_id);

                  return (
                    <tr key={assignment.id} className="hover:bg-[#fafcfb]">
                      <td className="px-5 py-4">
                        <p className="font-semibold">
                          {teacher ? teacherName(teacher) : "Unknown teacher"}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {teacher?.employee_number ?? "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {subject?.name ?? "Unknown subject"}
                      </td>

                      <td className="px-5 py-4">
                        {schoolClass?.name ?? "Unknown class"}
                      </td>

                      <td className="px-5 py-4">
                        {arm?.name ?? "Entire class"}
                      </td>

                      <td className="px-5 py-4">
                        {session?.name ?? "Unknown session"}
                      </td>

                      <td className="px-5 py-4">
                        {canManage && (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                startSubjectAssignment(assignment)
                              }
                              className="rounded-lg border border-line p-2 hover:bg-canvas"
                              title="Edit assignment"
                            >
                              <Edit2 size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void deleteSubjectAssignment(assignment)
                              }
                              disabled={deletingId === assignment.id}
                              className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                              title="Remove assignment"
                            >
                              {deletingId === assignment.id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </AssignmentTable>
            </section>
          )}

          {activeTab === "form" && (
            <section className="space-y-5">
              <div className="rounded-2xl border border-line bg-white p-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-emerald-50 p-3 text-brand">
                    <ClipboardList size={21} />
                  </div>

                  <div>
                    <h2 className="font-semibold">
                      Form Teacher assignments
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-muted">
                      Assign one Form Teacher to an entire class or to a
                      specific class arm for an academic session. A class-wide
                      assignment cannot coexist with arm-specific assignments
                      for the same class and session.
                    </p>
                  </div>
                </div>
              </div>

              {editingFormTeacher !== null || (
                formTeacherForm.teacher_id !== "" ||
                formTeacherForm.class_id !== "" ||
                formTeacherForm.session_id !== ""
              ) ? (
                <AssignmentPanel
                  title={
                    editingFormTeacher
                      ? "Edit Form Teacher assignment"
                      : "New Form Teacher assignment"
                  }
                  onSubmit={saveFormTeacherAssignment}
                  onCancel={cancelFormTeacherAssignment}
                  saving={saving}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Form Teacher" required>
                      <select
                        required
                        value={formTeacherForm.teacher_id}
                        onChange={(event) =>
                          setFormTeacherForm({
                            ...formTeacherForm,
                            teacher_id: event.target.value,
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select teacher</option>
                        {activeTeachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {teacherName(teacher)} — {teacher.employee_number}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Academic session" required>
                      <select
                        required
                        value={formTeacherForm.session_id}
                        onChange={(event) =>
                          setFormTeacherForm({
                            ...formTeacherForm,
                            session_id: event.target.value,
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select session</option>
                        {availableSessions.map((session) => (
                          <option key={session.id} value={session.id}>
                            {session.name}
                            {session.is_current ? " (Current)" : ""}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Class" required>
                      <select
                        required
                        value={formTeacherForm.class_id}
                        onChange={(event) =>
                          setFormTeacherForm({
                            ...formTeacherForm,
                            class_id: event.target.value,
                            class_arm_id: "",
                          })
                        }
                        className="form-input"
                      >
                        <option value="">Select class</option>
                        {classes.map((schoolClass) => (
                          <option
                            key={schoolClass.id}
                            value={schoolClass.id}
                          >
                            {schoolClass.name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Class arm">
                      <select
                        value={formTeacherForm.class_arm_id}
                        onChange={(event) =>
                          setFormTeacherForm({
                            ...formTeacherForm,
                            class_arm_id: event.target.value,
                          })
                        }
                        disabled={!formTeacherForm.class_id}
                        className="form-input"
                      >
                        <option value="">
                          {formTeacherForm.class_id
                            ? "Entire class"
                            : "Select a class first"}
                        </option>

                        {armsForClass(formTeacherForm.class_id).map((arm) => (
                          <option key={arm.id} value={arm.id}>
                            {arm.name}
                          </option>
                        ))}
                      </select>

                      <p className="mt-1 text-xs text-muted">
                        Leave blank to assign one Form Teacher to the entire
                        class. This prevents separate Form Teachers being
                        assigned to its arms for the same session.
                      </p>
                    </Field>
                  </div>
                </AssignmentPanel>
              ) : null}

              {classes.length === 0 ||
              sessions.length === 0 ||
              activeTeachers.length === 0 ? (
                <Notice
                  type="error"
                  message="Assignment options are incomplete. Ensure that you have registered active teachers, created classes and configured an academic session."
                />
              ) : null}

              <AssignmentTable
                title="Form Teacher allocation directory"
                description="Form Teacher responsibilities by class, arm and academic session."
                loading={loadingAssignments}
                emptyMessage="No Form Teacher assignments have been created yet."
                headers={[
                  "Form Teacher",
                  "Class",
                  "Class arm",
                  "Academic session",
                  "Actions",
                ]}
              >
                {formTeacherAssignments.map((assignment) => {
                  const teacher = teacherById(assignment.teacher_id);
                  const schoolClass = classById(assignment.class_id);
                  const arm = armById(assignment.class_arm_id);
                  const session = sessionById(assignment.session_id);

                  return (
                    <tr key={assignment.id} className="hover:bg-[#fafcfb]">
                      <td className="px-5 py-4">
                        <p className="font-semibold">
                          {teacher ? teacherName(teacher) : "Unknown teacher"}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {teacher?.employee_number ?? "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {schoolClass?.name ?? "Unknown class"}
                      </td>

                      <td className="px-5 py-4">
                        {arm?.name ?? "Entire class"}
                      </td>

                      <td className="px-5 py-4">
                        {session?.name ?? "Unknown session"}
                      </td>

                      <td className="px-5 py-4">
                        {canManage && (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                startFormTeacherAssignment(assignment)
                              }
                              className="rounded-lg border border-line p-2 hover:bg-canvas"
                              title="Edit assignment"
                            >
                              <Edit2 size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void deleteFormTeacherAssignment(assignment)
                              }
                              disabled={deletingId === assignment.id}
                              className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                              title="Remove assignment"
                            >
                              {deletingId === assignment.id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </AssignmentTable>
            </section>
          )}
        </>
      )}

      {modalOpen && (
        <Modal
          title={editing ? "Edit teacher record" : "Register teacher"}
          description={
            editing
              ? "Update this teacher's personal and employment information."
              : "Add a teacher to your school's teacher directory."
          }
          onClose={() => !saving && setModalOpen(false)}
        >
          <form onSubmit={saveTeacher} className="space-y-5">
            {!editing ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <div className="flex items-center gap-2 font-semibold">
                  <Check size={17} />
                  Automatic employee number
                </div>

                <p className="mt-1">
                  EduCore360 will automatically generate a permanent employee
                  number when this teacher is registered, for example
                  TCH/DEMO/001.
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
                    <option key={option.value} value={option.value}>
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
                    setForm({ ...form, first_name: event.target.value })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Last name" required>
                <input
                  required
                  value={form.last_name}
                  onChange={(event) =>
                    setForm({ ...form, last_name: event.target.value })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Middle name">
                <input
                  value={form.middle_name}
                  onChange={(event) =>
                    setForm({ ...form, middle_name: event.target.value })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Phone number">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm({ ...form, phone: event.target.value })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Email address">
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm({ ...form, email: event.target.value })
                  }
                  className="form-input"
                />
              </Field>

              <Field label="Qualification">
                <input
                  value={form.qualification}
                  onChange={(event) =>
                    setForm({ ...form, qualification: event.target.value })
                  }
                  placeholder="e.g. B.Ed, B.Sc, NCE"
                  className="form-input"
                />
              </Field>

              <Field label="Specialization">
                <input
                  value={form.specialization}
                  onChange={(event) =>
                    setForm({ ...form, specialization: event.target.value })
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
                    setForm({ ...form, employment_date: event.target.value })
                  }
                  className="form-input"
                />
              </Field>
            </div>

            {error && <Notice type="error" message={error} />}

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
                  <Loader2 size={16} className="animate-spin" />
                )}

                {editing ? "Save changes" : "Register teacher"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function AssignmentPanel({
  title,
  onSubmit,
  onCancel,
  saving,
  children,
}: {
  title: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  saving: boolean;
  children: ReactNode;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-soft"
    >
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-muted">
          Select the teacher and the academic allocation details.
        </p>
      </div>

      {children}

      <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row">
        <button
          type="button"
          onClick={onCancel}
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
          {saving && <Loader2 size={16} className="animate-spin" />}
          Save assignment
        </button>
      </div>
    </form>
  );
}

function AssignmentTable({
  title,
  description,
  loading,
  emptyMessage,
  headers,
  children,
}: {
  title: string;
  description: string;
  loading: boolean;
  emptyMessage: string;
  headers: string[];
  children: ReactNode;
}) {
  const hasChildren =
    Array.isArray(children) ? children.length > 0 : Boolean(children);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <div className="border-b border-line p-5">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted">
          <Loader2 size={17} className="animate-spin" />
          Loading assignments...
        </div>
      ) : !hasChildren ? (
        <div className="p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-canvas text-muted">
            <CalendarDays size={20} />
          </div>

          <p className="mt-3 text-sm text-muted">{emptyMessage}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                {headers.map((header) => (
                  <th
                    key={header}
                    className="px-5 py-3 font-semibold"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-line">{children}</tbody>
          </table>
        </div>
      )}
    </section>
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

function StatusBadge({ status }: { status: TeacherStatus }) {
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
