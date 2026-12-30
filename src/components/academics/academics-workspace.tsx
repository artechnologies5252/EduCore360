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
  School,
  Users,
  Search,
  Layers3,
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

type ClassCategory = {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  created_at: string;
};

type SchoolClass = {
  id: string;
  school_id: string;
  category_id: string | null;
  name: string;
  level: string | null;
  description: string | null;
  created_at: string;
};

type ClassArm = {
  id: string;
  school_id: string;
  class_id: string;
  name: string;
  capacity: number | null;
  created_at: string;
};

type Subject = {
  id: string;
  school_id: string;
  name: string;
  code: string | null;
  description: string | null;
  created_at: string;
};

type ClassSubjectAllocation = {
  id: string;
  school_id: string;
  class_id: string;
  class_arm_id: string | null;
  subject_id: string;
  session_id: string;
  allocation_type: string;
  created_at: string;
};

type AllocationScope = "category" | "class" | "arm";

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

type CategoryForm = {
  name: string;
  description: string;
};

type ClassForm = {
  category_id: string;
  name: string;
  level: string;
  description: string;
};

type ArmForm = {
  class_id: string;
  name: string;
  capacity: string;
};

type SubjectForm = {
  name: string;
  code: string;
  description: string;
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

const emptyCategoryForm = (): CategoryForm => ({
  name: "",
  description: "",
});

const emptyClassForm = (): ClassForm => ({
  category_id: "",
  name: "",
  level: "",
  description: "",
});

const emptyArmForm = (): ArmForm => ({
  class_id: "",
  name: "",
  capacity: "",
});

const emptySubjectForm = (): SubjectForm => ({
  name: "",
  code: "",
  description: "",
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
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classArms, setClassArms] = useState<ClassArm[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classSubjectAllocations, setClassSubjectAllocations] =
    useState<ClassSubjectAllocation[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [allocationScope, setAllocationScope] =
    useState<AllocationScope>("category");
  const [allocationCategoryId, setAllocationCategoryId] = useState("");
  const [allocationClassId, setAllocationClassId] = useState("");
  const [allocationArmId, setAllocationArmId] = useState("");
  const [allocationSubjectId, setAllocationSubjectId] = useState("");
  const [allocationType, setAllocationType] =
    useState<"compulsory" | "elective">("compulsory");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");

  const [sessionModal, setSessionModal] = useState(false);
  const [termModal, setTermModal] = useState(false);
  const [categoryModal, setCategoryModal] = useState(false);
  const [classModal, setClassModal] = useState(false);
  const [armModal, setArmModal] = useState(false);
  const [subjectModal, setSubjectModal] = useState(false);

  const [editingSession, setEditingSession] =
    useState<AcademicSession | null>(null);
  const [editingTerm, setEditingTerm] =
    useState<AcademicTerm | null>(null);
  const [editingCategory, setEditingCategory] =
    useState<ClassCategory | null>(null);
  const [editingClass, setEditingClass] =
    useState<SchoolClass | null>(null);
  const [editingArm, setEditingArm] =
    useState<ClassArm | null>(null);
  const [editingSubject, setEditingSubject] =
    useState<Subject | null>(null);

  const [sessionForm, setSessionForm] =
    useState<SessionForm>(emptySessionForm);
  const [termForm, setTermForm] =
    useState<TermForm>(emptyTermForm);
  const [categoryForm, setCategoryForm] =
    useState<CategoryForm>(emptyCategoryForm);
  const [classForm, setClassForm] =
    useState<ClassForm>(emptyClassForm);
  const [armForm, setArmForm] =
    useState<ArmForm>(emptyArmForm);
  const [subjectForm, setSubjectForm] =
    useState<SubjectForm>(emptySubjectForm);

  const loadAcademicData = useCallback(async () => {
    if (!schoolId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [
      sessionResult,
      termResult,
      categoryResult,
      classResult,
      armResult,
      subjectResult,
      classSubjectResult,
    ] = await Promise.all([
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

      supabase
        .from("class_categories")
        .select("id, school_id, name, description, created_at")
        .eq("school_id", schoolId)
        .order("name", { ascending: true }),

      supabase
        .from("classes")
        .select(
          "id, school_id, category_id, name, level, description, created_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: true }),

      supabase
        .from("class_arms")
        .select("id, school_id, class_id, name, capacity, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: true }),

      supabase
        .from("subjects")
        .select("id, school_id, name, code, description, created_at")
        .eq("school_id", schoolId)
        .order("name", { ascending: true }),

      supabase
        .from("class_subjects")
        .select(
          "id, school_id, class_id, class_arm_id, subject_id, session_id, allocation_type, created_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),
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

    if (categoryResult.error) {
      setError(
        `Unable to load class categories: ${categoryResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (classResult.error) {
      setError(`Unable to load classes: ${classResult.error.message}`);
      setLoading(false);
      return;
    }

    if (armResult.error) {
      setError(`Unable to load class arms: ${armResult.error.message}`);
      setLoading(false);
      return;
    }

    if (subjectResult.error) {
      setError(`Unable to load subjects: ${subjectResult.error.message}`);
      setLoading(false);
      return;
    }

    if (classSubjectResult.error) {
      setError(
        `Unable to load class-subject allocations: ${classSubjectResult.error.message}`
      );
      setLoading(false);
      return;
    }

    const loadedSessions = (sessionResult.data ?? []) as AcademicSession[];

    setSessions(loadedSessions);
    setSelectedSessionId((previous) => {
      if (
        previous &&
        loadedSessions.some((session) => session.id === previous)
      ) {
        return previous;
      }

      return (
        loadedSessions.find((session) => session.is_current)?.id ??
        loadedSessions[0]?.id ??
        ""
      );
    });
    setTerms((termResult.data ?? []) as AcademicTerm[]);
    setCategories((categoryResult.data ?? []) as ClassCategory[]);
    setClasses((classResult.data ?? []) as SchoolClass[]);
    setClassArms((armResult.data ?? []) as ClassArm[]);
    setSubjects((subjectResult.data ?? []) as Subject[]);
    setClassSubjectAllocations(
      (classSubjectResult.data ?? []) as ClassSubjectAllocation[]
    );

    setLoading(false);
  }, [schoolId, supabase]);

  useEffect(() => {
    void loadAcademicData();
  }, [loadAcademicData]);

  const currentSession = sessions.find((session) => session.is_current);

  const termsBySession = useMemo(() => {
    return sessions.map((session) => ({
      session,
      terms: terms.filter((term) => term.session_id === session.id),
    }));
  }, [sessions, terms]);

  const armsByClass = useMemo(() => {
    return classes.map((schoolClass) => ({
      schoolClass,
      arms: classArms.filter((arm) => arm.class_id === schoolClass.id),
    }));
  }, [classes, classArms]);

  const classesByCategory = useMemo(() => {
    return categories.map((category) => ({
      category,
      assignedClasses: classes.filter(
        (schoolClass) => schoolClass.category_id === category.id
      ),
    }));
  }, [categories, classes]);

  const categoryNameById = useMemo(() => {
    return new Map(
      categories.map((category) => [category.id, category.name])
    );
  }, [categories]);

  const filteredSubjects = useMemo(() => {
    const query = subjectSearch.trim().toLowerCase();

    if (!query) return subjects;

    return subjects.filter((subject) =>
      [subject.name, subject.code ?? "", subject.description ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [subjects, subjectSearch]);

  const selectedSession = sessions.find(
    (session) => session.id === selectedSessionId
  );

  const selectedSessionAllocations = useMemo(
    () =>
      classSubjectAllocations.filter(
        (allocation) => allocation.session_id === selectedSessionId
      ),
    [classSubjectAllocations, selectedSessionId]
  );

  const allocationClassArms = useMemo(
    () => classArms.filter((arm) => arm.class_id === allocationClassId),
    [classArms, allocationClassId]
  );

  const classNameById = useMemo(
    () =>
      new Map(classes.map((schoolClass) => [schoolClass.id, schoolClass.name])),
    [classes]
  );

  const armNameById = useMemo(
    () => new Map(classArms.map((arm) => [arm.id, arm.name])),
    [classArms]
  );

  const subjectNameById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects]
  );

  async function saveClassSubjectAllocation(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setError("");
    setNotice("");

    if (!selectedSessionId) {
      setError(
        "Create or select an academic session before allocating subjects."
      );
      return;
    }

    if (!allocationSubjectId) {
      setError("Select a subject to allocate.");
      return;
    }

    let targetClasses: SchoolClass[] = [];
    let targetArmId: string | null = null;

    if (allocationScope === "category") {
      if (!allocationCategoryId) {
        setError("Select a class category.");
        return;
      }

      targetClasses = classes.filter(
        (schoolClass) => schoolClass.category_id === allocationCategoryId
      );
    } else {
      if (!allocationClassId) {
        setError("Select a class.");
        return;
      }

      const selectedClass = classes.find(
        (schoolClass) => schoolClass.id === allocationClassId
      );

      if (selectedClass) targetClasses = [selectedClass];

      if (allocationScope === "arm") {
        if (!allocationArmId) {
          setError("Select a class arm.");
          return;
        }

        const selectedArm = classArms.find(
          (arm) =>
            arm.id === allocationArmId &&
            arm.class_id === allocationClassId
        );

        if (!selectedArm) {
          setError(
            "The selected class arm does not belong to the selected class."
          );
          return;
        }

        targetArmId = selectedArm.id;
      }
    }

    if (targetClasses.length === 0) {
      setError(
        allocationScope === "category"
          ? "There are no classes in the selected category."
          : "The selected class could not be found."
      );
      return;
    }

    const existing = classSubjectAllocations.filter(
      (allocation) =>
        allocation.session_id === selectedSessionId &&
        allocation.subject_id === allocationSubjectId
    );

    const rows = targetClasses
      .filter((schoolClass) => {
        const sameClass = existing.filter(
          (allocation) => allocation.class_id === schoolClass.id
        );

        // Whole-class allocation conflicts with any arm allocation.
        // Arm allocation conflicts with a whole-class allocation
        // or the same arm. Existing coverage is skipped.
        if (targetArmId === null) return sameClass.length === 0;

        return !sameClass.some(
          (allocation) =>
            allocation.class_arm_id === null ||
            allocation.class_arm_id === targetArmId
        );
      })
      .map((schoolClass) => ({
        school_id: schoolId,
        class_id: schoolClass.id,
        class_arm_id: targetArmId,
        subject_id: allocationSubjectId,
        session_id: selectedSessionId,
        allocation_type: allocationType,
      }));

    if (rows.length === 0) {
      setError(
        "No new allocation was created. The selected subject is already allocated to the selected class or arm for this session."
      );
      return;
    }

    setSaving(true);

    const result = await supabase.from("class_subjects").insert(rows);

    if (result.error) {
      setError(
        `Unable to save class-subject allocation: ${result.error.message}`
      );
      setSaving(false);
      return;
    }

    const skipped = targetClasses.length - rows.length;

    setNotice(
      `${subjectNameById.get(allocationSubjectId) ?? "Subject"} allocated as ${allocationType} to ${rows.length} ${rows.length === 1 ? "class" : "classes"}${targetArmId ? " arm" : ""} for ${selectedSession?.name ?? "the selected session"}.${skipped > 0 ? ` ${skipped} existing allocation${skipped === 1 ? " was" : "s were"} skipped.` : ""}`
    );

    await loadAcademicData();
    setSaving(false);
  }

  // Academic sessions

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
