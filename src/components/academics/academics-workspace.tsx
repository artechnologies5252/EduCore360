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
        .select(
          "id, school_id, name, description, created_at"
        )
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
        .select(
          "id, school_id, class_id, name, capacity, created_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: true }),

      supabase
        .from("subjects")
        .select(
          "id, school_id, name, code, description, created_at"
        )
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
      setError(
        `Unable to load classes: ${classResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (armResult.error) {
      setError(
        `Unable to load class arms: ${armResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (subjectResult.error) {
      setError(
        `Unable to load subjects: ${subjectResult.error.message}`
      );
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
      if (previous && loadedSessions.some((session) => session.id === previous)) {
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

  const currentSession = sessions.find(
    (session) => session.is_current
  );

  const termsBySession = useMemo(() => {
    return sessions.map((session) => ({
      session,
      terms: terms.filter((term) => term.session_id === session.id),
    }));
  }, [sessions, terms]);

  const armsByClass = useMemo(() => {
    return classes.map((schoolClass) => ({
      schoolClass,
      arms: classArms.filter(
        (arm) => arm.class_id === schoolClass.id
      ),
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
      [
        subject.name,
        subject.code ?? "",
        subject.description ?? "",
      ]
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

        // A whole-class allocation conflicts with any arm allocation,
        // while an arm allocation conflicts with a whole-class allocation
        // or the same arm. Skip existing coverage to avoid overlap errors.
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
        .select(
          "id, school_id, name, description, created_at"
        )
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
        .select(
          "id, school_id, class_id, name, capacity, created_at"
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: true }),

      supabase
        .from("subjects")
        .select(
          "id, school_id, name, code, description, created_at"
        )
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
      setError(
        `Unable to load classes: ${classResult.error.message}`
      );
      setLoading(false);
      return;
    }
          );
      setLoading(false);
      return;
    }

    if (armResult.error) {
      setError(
        `Unable to load class arms: ${armResult.error.message}`
      );
      setLoading(false);
      return;
    }

    if (subjectResult.error) {
      setError(
        `Unable to load subjects: ${subjectResult.error.message}`
      );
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
      if (previous && loadedSessions.some((session) => session.id === previous)) {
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

  const currentSession = sessions.find(
    (session) => session.is_current
  );

  const termsBySession = useMemo(() => {
    return sessions.map((session) => ({
      session,
      terms: terms.filter((term) => term.session_id === session.id),
    }));
  }, [sessions, terms]);

  const armsByClass = useMemo(() => {
    return classes.map((schoolClass) => ({
      schoolClass,
      arms: classArms.filter(
        (arm) => arm.class_id === schoolClass.id
      ),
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
      [
        subject.name,
        subject.code ?? "",
        subject.description ?? "",
      ]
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
    () => new Map(classes.map((schoolClass) => [schoolClass.id, schoolClass.name])),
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
      setError("Create or select an academic session before allocating subjects.");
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
          setError("The selected class arm does not belong to the selected class.");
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

        // A whole-class allocation conflicts with any arm allocation,
        // while an arm allocation conflicts with a whole-class allocation
        // or the same arm. Skip existing coverage to avoid overlap errors.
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
  async function setCurrentSession(session: AcademicSession) {
    if (!schoolId || !canManage || session.is_current) return;

    setError("");
    setNotice("");
    setSaving(true);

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

  // Academic terms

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

  async function setCurrentTerm(term: AcademicTerm) {
    if (!schoolId || !canManage || term.is_current) return;

    setError("");
    setNotice("");
    setSaving(true);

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

  // Class categories

  function openNewCategory() {
    setEditingCategory(null);
    setCategoryForm(emptyCategoryForm());
    setError("");
    setNotice("");
    setCategoryModal(true);
  }

  function openEditCategory(category: ClassCategory) {
    setEditingCategory(category);
    setCategoryForm({
      name: category.name,
      description: category.description ?? "",
    });
    setError("");
    setNotice("");
    setCategoryModal(true);
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = categoryForm.name.trim();
    const description = categoryForm.description.trim();

    if (!name) {
      setError("Enter a class category name.");
      setSaving(false);
      return;
    }

    const payload = {
      name,
      description: description || null,
    };

    const result = editingCategory
      ? await supabase
          .from("class_categories")
          .update(payload)
          .eq("id", editingCategory.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("class_categories")
          .insert({
            ...payload,
            school_id: schoolId,
          });

    if (result.error) {
      setError(
        `Unable to ${editingCategory ? "update" : "create"} class category: ${result.error.message}`
      );
      setSaving(false);
      return;
    }

    setCategoryModal(false);
    setNotice(
      editingCategory
        ? "Class category updated successfully."
        : "Class category created successfully."
    );

    await loadAcademicData();
    setSaving(false);
  }

  // Classes

  function openNewClass() {
    setEditingClass(null);
    setClassForm(emptyClassForm());
    setError("");
    setClassModal(true);
  }

  function openEditClass(schoolClass: SchoolClass) {
    setEditingClass(schoolClass);
    setClassForm({
      category_id: schoolClass.category_id ?? "",
      name: schoolClass.name,
      level: schoolClass.level ?? "",
      description: schoolClass.description ?? "",
    });
    setError("");
    setClassModal(true);
  }

  async function saveClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = classForm.name.trim();

    if (!name) {
      setError("Enter a class name.");
      setSaving(false);
      return;
    }

    const payload = {
      category_id: classForm.category_id || null,
      name,
      level: classForm.level.trim() || null,
      description: classForm.description.trim() || null,
    };

    const result = editingClass
      ? await supabase
          .from("classes")
          .update(payload)
          .eq("id", editingClass.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("classes")
          .insert({
            ...payload,
            school_id: schoolId,
          });

    if (result.error) {
      setError(
        `Unable to ${editingClass ? "update" : "create"} class: ${result.error.message}`
      );
      setSaving(false);
      return;
    }

    setClassModal(false);
    setNotice(
      editingClass
        ? "Class updated successfully."
        : "Class created successfully."
    );

    await loadAcademicData();
    setSaving(false);
  }
    setArmModal(true);
  }

  function openEditArm(arm: ClassArm) {
    setEditingArm(arm);
    setArmForm({
      class_id: arm.class_id,
      name: arm.name,
      capacity: arm.capacity === null ? "" : String(arm.capacity),
    });
    setError("");
    setArmModal(true);
  }

  async function saveArm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = armForm.name.trim();
    const capacityText = armForm.capacity.trim();
    const capacity = capacityText ? Number(capacityText) : null;

    if (!armForm.class_id) {
      setError("Select the parent class for this arm.");
      setSaving(false);
      return;
    }

    if (!name) {
      setError("Enter a class arm name.");
      setSaving(false);
      return;
    }

    if (
      capacity !== null &&
      (!Number.isInteger(capacity) || capacity < 1)
    ) {
      setError("Capacity must be a positive whole number.");
      setSaving(false);
      return;
    }

    const payload = {
      class_id: armForm.class_id,
      name,
      capacity,
    };

    const result = editingArm
      ? await supabase
          .from("class_arms")
          .update(payload)
          .eq("id", editingArm.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("class_arms")
          .insert({
            ...payload,
            school_id: schoolId,
          });

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setArmModal(false);
    setNotice(
      editingArm
        ? "Class arm updated successfully."
        : "Class arm created successfully."
    );

    await loadAcademicData();
    setSaving(false);
  }

  // Subjects

  function openNewSubject() {
    setEditingSubject(null);
    setSubjectForm(emptySubjectForm());
    setError("");
    setNotice("");
    setSubjectModal(true);
  }

  function openEditSubject(subject: Subject) {
    setEditingSubject(subject);
    setSubjectForm({
      name: subject.name,
      code: subject.code ?? "",
      description: subject.description ?? "",
    });
    setError("");
    setNotice("");
    setSubjectModal(true);
  }

  async function saveSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!schoolId || !canManage) return;

    setSaving(true);
    setError("");
    setNotice("");

    const name = subjectForm.name.trim();
    const code = subjectForm.code.trim();
    const description = subjectForm.description.trim();

    if (!name) {
      setError("Enter a subject name.");
      setSaving(false);
      return;
    }

    const payload = {
      name,
      code: code || null,
      description: description || null,
    };

    const result = editingSubject
      ? await supabase
          .from("subjects")
          .update(payload)
          .eq("id", editingSubject.id)
          .eq("school_id", schoolId)
      : await supabase
          .from("subjects")
          .insert({
            ...payload,
            school_id: schoolId,
          });

    if (result.error) {
      setError(
        `Unable to ${editingSubject ? "update" : "create"} subject: ${result.error.message}`
      );
      setSaving(false);
      return;
    }

    setSubjectModal(false);
    setNotice(
      editingSubject
        ? "Subject updated successfully."
        : "Subject created successfully."
    );

    await loadAcademicData();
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
            Manage academic sessions, terms, class categories, classes,
            class arms and the subjects offered by your school.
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

      {/* Summary cards */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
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
          label="Class categories"
          value={categories.length}
          icon={<Layers3 size={19} />}
        />
        <StatCard
          label="Classes"
          value={classes.length}
          icon={<School size={19} />}
        />
        <StatCard
          label="Class arms"
          value={classArms.length}
          icon={<Users size={19} />}
        />
        <StatCard
          label="Subjects"
          value={subjects.length}
          icon={<BookOpen size={19} />}
        />
      </div>

      {/* Academic sessions */}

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

      {/* Academic terms */}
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

      {/* Class categories */}

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Class categories</h2>
            <p className="mt-1 text-xs text-muted">
              Organise your classes into school-defined categories such as
              Primary, Junior Secondary and Senior Secondary.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openNewCategory}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Plus size={17} />
              Add category
            </button>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : categories.length === 0 ? (
          <EmptyState
            title="No class categories"
            description="Create categories to organise your school's classes. You can assign each class to a category when creating or editing it."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Assigned classes</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {classesByCategory.map(({ category, assignedClasses }) => (
                  <tr key={category.id} className="hover:bg-[#fafcfb]">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{category.name}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        {assignedClasses.length}{" "}
                        {assignedClasses.length === 1 ? "class" : "classes"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-muted">
                      <span className="block max-w-sm truncate">
                        {category.description || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {canManage && (
                        <button
                          onClick={() => openEditCategory(category)}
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

        {!loading && categories.length > 0 && (
          <div className="border-t border-line px-5 py-3 text-xs text-muted">
            {classes.filter((schoolClass) => !schoolClass.category_id).length}{" "}
            {classes.filter((schoolClass) => !schoolClass.category_id).length === 1
              ? "class is"
              : "classes are"}{" "}
            currently without a category.
          </div>
        )}
      </section>

      {/* Classes and class arms */}

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Classes and class arms</h2>
            <p className="mt-1 text-xs text-muted">
              Create the classes your school operates and organise them into arms.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openNewClass}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Plus size={17} />
              Add class
            </button>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : classes.length === 0 ? (
          <EmptyState
            title="No classes configured"
            description="Create your first class, such as JSS 1, JSS 2 or SS 1. You can then add arms under each class."
          />
        ) : (
          <div className="divide-y divide-line">
            {armsByClass.map(({ schoolClass, arms }) => (
              <div key={schoolClass.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold">{schoolClass.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {schoolClass.level && (
                        <span>Level: {schoolClass.level}</span>
                      )}
                      <span>
                        Category:{" "}
                        {schoolClass.category_id
                          ? categoryNameById.get(schoolClass.category_id) ??
                            "Category unavailable"
                          : "No category assigned"}
                      </span>
                      <span>
                        {arms.length} {arms.length === 1 ? "arm" : "arms"}
                      </span>
                    </div>
                    {schoolClass.description && (
                      <p className="mt-2 text-sm text-muted">
                        {schoolClass.description}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => openNewArm(schoolClass.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                      >
                        <Plus size={14} />
                        Add arm
                      </button>
                      <button
                        onClick={() => openEditClass(schoolClass)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"
                      >
                        <Edit2 size={14} />
                        Edit class
                      </button>
                    </div>
                  )}
                </div>

                {arms.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-canvas p-4 text-sm text-muted">
                    No arms have been created for this class yet.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[500px] text-left text-sm">
                      <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                        <tr>
                          <th className="px-4 py-3">Arm</th>
                          <th className="px-4 py-3">Capacity</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {arms.map((arm) => (
                          <tr key={arm.id}>
                            <td className="px-4 py-3 font-medium">
                              {schoolClass.name} – {arm.name}
                            </td>
                            <td className="px-4 py-3 text-muted">
                              {arm.capacity ?? "Not set"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {canManage && (
                                <button
                                  onClick={() => openEditArm(arm)}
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
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subjects */}
            <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Subject directory</h2>
            <p className="mt-1 text-xs text-muted">
              Register and manage the subjects offered by your school.
              Subjects can later be assigned to classes and teachers.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openNewSubject}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Plus size={17} />
              Add subject
            </button>
          )}
        </div>

        <div className="border-b border-line p-4">
          <div className="relative max-w-md">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={subjectSearch}
              onChange={(event) => setSubjectSearch(event.target.value)}
              placeholder="Search subjects by name or code..."
              className="form-input pl-10"
            />
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : subjects.length === 0 ? (
          <EmptyState
            title="No subjects registered"
            description="Add your first subject, such as Mathematics, English Language or Basic Science."
          />
        ) : filteredSubjects.length === 0 ? (
          <EmptyState
            title="No matching subjects"
            description="Try another subject name or code."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Subject code</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredSubjects.map((subject) => (
                  <tr key={subject.id} className="hover:bg-[#fafcfb]">
                    <td className="px-5 py-4 font-semibold">
                      {subject.name}
                    </td>
                    <td className="px-5 py-4 text-muted">
                      {subject.code || "—"}
                    </td>
                    <td className="px-5 py-4 text-muted">
                      <span className="block max-w-sm truncate">
                        {subject.description || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {canManage && (
                        <button
                          onClick={() => openEditSubject(subject)}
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

        {!loading && subjects.length > 0 && (
          <div className="border-t border-line px-5 py-3 text-xs text-muted">
            Showing {filteredSubjects.length} of {subjects.length} subjects.
          </div>
        )}
      </section>

      {/* Class-subject allocation */}

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="border-b border-line p-5">
          <h2 className="font-semibold">Class–Subject Allocation</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Allocate registered subjects to a class category, an entire class,
            or an individual class arm for a selected academic session.
          </p>
        </div>

        <div className="grid gap-5 p-5">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
            <Field label="Academic session" required>
              <select
                value={selectedSessionId}
                onChange={(event) => setSelectedSessionId(event.target.value)}
                disabled={sessions.length === 0 || saving}
                className="form-input"
              >
                <option value="">Select academic session</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name}{session.is_current ? " (Current)" : ""}
                  </option>
                ))}
              </select>
            </Field>
            <p className="mt-2 text-xs text-muted">
              This session is automatically attached to every allocation below.
              Changing the selection only changes the records being viewed or
              newly created; existing allocations in other sessions remain intact.
            </p>
          </div>

          {canManage ? (
            <form
              onSubmit={saveClassSubjectAllocation}
              className="grid gap-4 rounded-xl border border-line p-4"
            >
              <div>
                <h3 className="text-sm font-semibold">Allocate a subject</h3>
                <p className="mt-1 text-xs text-muted">
                  A category or whole-class allocation applies to all current
                  and future arms. You do not need to create a separate row for
                  every arm.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Allocation scope" required>
                  <select
                    value={allocationScope}
                    onChange={(event) => {
                      const value = event.target.value as AllocationScope;
                      setAllocationScope(value);
                      setAllocationArmId("");
                    }}
                    className="form-input"
                  >
                    <option value="category">All classes in a category</option>
                    <option value="class">Entire class (all arms)</option>
                    <option value="arm">Individual class arm</option>
                  </select>
                </Field>

                <Field label="Subject" required>
                  <select
                    required
                    value={allocationSubjectId}
                    onChange={(event) =>
                      setAllocationSubjectId(event.target.value)
                    }
                    className="form-input"
                  >
                    <option value="">Select subject</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}{subject.code ? ` (${subject.code})` : ""}
                      </option>
                    ))}
                  </select>
                </Field>

                {allocationScope === "category" ? (
                  <Field label="Class category" required>
                    <select
                      required
                      value={allocationCategoryId}
                      onChange={(event) =>
                        setAllocationCategoryId(event.target.value)
                      }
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
                ) : (
                  <Field label="Class" required>
                    <select
                      required
                      value={allocationClassId}
                      onChange={(event) => {
                        setAllocationClassId(event.target.value);
                        setAllocationArmId("");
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

                {allocationScope === "arm" && (
                  <Field label="Class arm" required>
                    <select
                      required
                      value={allocationArmId}
                      onChange={(event) =>
                        setAllocationArmId(event.target.value)
                      }
                      disabled={!allocationClassId}
                      className="form-input"
                    >
                      <option value="">Select class arm</option>
                      {allocationClassArms.map((arm) => (
                        <option key={arm.id} value={arm.id}>
                          {arm.name}
                        </option>
                      ))}
                    </select>
                    {allocationClassId && allocationClassArms.length === 0 && (
                      <p className="mt-1 text-xs text-muted">
                        No arms have been created for this class.
                      </p>
                    )}
                  </Field>
                )}

                <Field label="Subject requirement" required>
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

              <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-xl text-xs leading-5 text-muted">
                  Duplicate or overlapping allocations are skipped. A whole-class
                  allocation covers all arms; an arm-specific allocation is only
                  available when that subject is not already allocated to the
                  whole class.
                </p>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    !selectedSessionId ||
                    subjects.length === 0 ||
                    classes.length === 0 ||
                    (allocationScope === "category" && categories.length === 0)
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  Save allocation
                </button>
              </div>
            </form>
          ) : (
            <p className="rounded-xl bg-canvas p-4 text-sm text-muted">
              You have view access to class-subject allocations. A school
              administrator or principal can create allocations.
            </p>
          )}

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Allocated subjects</h3>
                <p className="mt-1 text-xs text-muted">
                  {selectedSession
                    ? `Allocations for ${selectedSession.name}`
                    : "Select an academic session to view allocations."}
                </p>
              </div>
              <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-muted">
                {selectedSessionAllocations.length} allocation
                {selectedSessionAllocations.length === 1 ? "" : "s"}
              </span>
            </div>

            {!selectedSessionId ? (
              <EmptyState
                title="No session selected"
                description="Select an academic session to view its subject allocations."
              />
            ) : selectedSessionAllocations.length === 0 ? (
              <EmptyState
                title="No subjects allocated"
                description="Use the allocation form above to assign subjects to classes for this session."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-canvas text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Arm coverage</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Requirement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {selectedSessionAllocations.map((allocation) => (
                      <tr key={allocation.id}>
                        <td className="px-4 py-3 font-medium">
                          {classNameById.get(allocation.class_id) ?? "Class unavailable"}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {allocation.class_arm_id
                            ? armNameById.get(allocation.class_arm_id) ?? "Arm unavailable"
                            : "Entire class (all arms)"}
                        </td>
                        <td className="px-4 py-3">
                          {subjectNameById.get(allocation.subject_id) ?? "Subject unavailable"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                              allocation.allocation_type === "elective"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {allocation.allocation_type || "compulsory"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Session modal */}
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

      {/* Term modal */}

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

      {/* Class category modal */}

      {categoryModal && (
        <Modal
          title={editingCategory ? "Edit class category" : "Add class category"}
          description="Create a category for grouping the classes operated by your school."
          saving={saving}
          onClose={() => setCategoryModal(false)}
        >
          <form onSubmit={saveCategory} className="space-y-4">
            <Field label="Category name" required>
              <input
                required
                maxLength={120}
                value={categoryForm.name}
                onChange={(event) =>
                  setCategoryForm({
                    ...categoryForm,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. Junior Secondary"
                className="form-input"
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={3}
                maxLength={1000}
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm({
                    ...categoryForm,
                    description: event.target.value,
                  })
                }
                placeholder="Optional category description"
                className="form-input"
              />
            </Field>

            <p className="text-xs text-muted">
              Categories can be assigned to classes when creating or editing
              those classes. Existing class assignments will be retained when
              you edit a category.
            </p>

            <ModalActions
              saving={saving}
              submitLabel={
                editingCategory ? "Save changes" : "Create category"
              }
              onCancel={() => setCategoryModal(false)}
            />
          </form>
        </Modal>
      )}

      {/* Class modal */}

      {classModal && (
        <Modal
          title={editingClass ? "Edit class" : "Add class"}
          description="Create a class and optionally assign it to a class category."
          saving={saving}
          onClose={() => setClassModal(false)}
        >
          <form onSubmit={saveClass} className="space-y-4">
            <Field label="Class name" required>
              <input
                required
                value={classForm.name}
                onChange={(event) =>
                  setClassForm({
                    ...classForm,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. JSS 1"
                className="form-input"
              />
            </Field>

            <Field label="Class category">
              <select
                value={classForm.category_id}
                onChange={(event) =>
                  setClassForm({
                    ...classForm,
                    category_id: event.target.value,
                  })
                }
                className="form-input"
              >
                <option value="">No category assigned</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="mt-1 text-xs text-muted">
                  No categories have been created yet. You can create
                  categories from the Class Categories section.
                </p>
              )}
            </Field>

            <Field label="Level">
              <input
                value={classForm.level}
                onChange={(event) =>
                  setClassForm({
                    ...classForm,
                    level: event.target.value,
                  })
                }
                placeholder="e.g. Junior Secondary"
                className="form-input"
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={3}
                value={classForm.description}
                onChange={(event) =>
                  setClassForm({
                    ...classForm,
                    description: event.target.value,
                  })
                }
                placeholder="Optional description"
                className="form-input"
              />
            </Field>

            <ModalActions
              saving={saving}
              submitLabel={editingClass ? "Save changes" : "Create class"}
              onCancel={() => setClassModal(false)}
            />
          </form>
        </Modal>
      )}

      {/* Class arm modal */}

      {armModal && (
        <Modal
          title={editingArm ? "Edit class arm" : "Add class arm"}
          description="Create an arm under one of your school's classes."
          saving={saving}
          onClose={() => setArmModal(false)}
        >
          <form onSubmit={saveArm} className="space-y-4">
            <Field label="Parent class" required>
              <select
                required
                value={armForm.class_id}
                onChange={(event) =>
                  setArmForm({
                    ...armForm,
                    class_id: event.target.value,
                  })
                }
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

            <Field label="Arm name" required>
              <input
                required
                value={armForm.name}
                onChange={(event) =>
                  setArmForm({
                    ...armForm,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. A"
                className="form-input"
              />
            </Field>

            <Field label="Student capacity">
              <input
                type="number"
                min="1"
                step="1"
                value={armForm.capacity}
                onChange={(event) =>
                  setArmForm({
                    ...armForm,
                    capacity: event.target.value,
                  })
                }
                placeholder="Optional maximum number of students"
                className="form-input"
              />
            </Field>

            <ModalActions
              saving={saving}
              submitLabel={editingArm ? "Save changes" : "Create arm"}
              onCancel={() => setArmModal(false)}
            />
          </form>
        </Modal>
      )}

      {/* Subject modal */}

      {subjectModal && (
        <Modal
          title={editingSubject ? "Edit subject" : "Register subject"}
          description="Enter the subject details for your school's subject directory."
          saving={saving}
          onClose={() => setSubjectModal(false)}
        >
          <form onSubmit={saveSubject} className="space-y-4">
            <Field label="Subject name" required>
              <input
                required
                maxLength={120}
                value={subjectForm.name}
                onChange={(event) =>
                  setSubjectForm({
                    ...subjectForm,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. Mathematics"
                className="form-input"
              />
            </Field>

            <Field label="Subject code">
              <input
                maxLength={30}
                value={subjectForm.code}
                onChange={(event) =>
                  setSubjectForm({
                    ...subjectForm,
                    code: event.target.value,
                  })
                }
                placeholder="e.g. MTH101 (optional)"
                className="form-input"
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={3}
                maxLength={1000}
                value={subjectForm.description}
                onChange={(event) =>
                  setSubjectForm({
                    ...subjectForm,
                    description: event.target.value,
                  })
                }
                placeholder="Optional subject description"
                className="form-input"
              />
            </Field>

            <ModalActions
              saving={saving}
              submitLabel={editingSubject ? "Save changes" : "Register subject"}
              onCancel={() => setSubjectModal(false)}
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
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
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
