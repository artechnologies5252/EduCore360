"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ChevronDown, Edit2, Loader2, Plus, Search, SlidersHorizontal, UserRound, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  school_id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  admission_date: string;
  photo_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type StudentForm = {
  admission_number: string;
  first_name: string;
  last_name: string;
  middle_name: string;
  gender: string;
  date_of_birth: string;
  email: string;
  phone: string;
  address: string;
  admission_date: string;
  status: string;
};

const emptyForm = (): StudentForm => ({
  admission_number: "", first_name: "", last_name: "", middle_name: "", gender: "",
  date_of_birth: "", email: "", phone: "", address: "",
  admission_date: new Date().toISOString().slice(0, 10), status: "active",
});
const fullName = (s: Student) => [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" ");
const prettyDate = (value: string | null) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString() : "—";

export default function StudentsWorkspace({ schoolId }: { schoolId: string | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentForm>(emptyForm);

  const loadStudents = useCallback(async () => {
    if (!schoolId) { setLoading(false); return; }
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("students")
      .select("id, school_id, admission_number, first_name, last_name, middle_name, gender, date_of_birth, email, phone, address, admission_date, photo_url, status, created_at, updated_at")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else setStudents((data ?? []) as Student[]);
    setLoading(false);
  }, [schoolId, supabase]);

  useEffect(() => { void loadStudents(); }, [loadStudents]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch = !term || [fullName(student), student.admission_number, student.email ?? "", student.phone ?? ""]
        .some((value) => value.toLowerCase().includes(term));
      const matchesStatus = statusFilter === "all" || student.status?.toLowerCase() === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [students, search, statusFilter]);

  const activeCount = students.filter((s) => s.status?.toLowerCase() === "active").length;
  const inactiveCount = students.length - activeCount;

  function openNew() { setEditing(null); setForm(emptyForm()); setError(""); setModalOpen(true); }
  function openEdit(student: Student) {
    setEditing(student);
    setForm({
      admission_number: student.admission_number, first_name: student.first_name, last_name: student.last_name,
      middle_name: student.middle_name ?? "", gender: student.gender ?? "", date_of_birth: student.date_of_birth ?? "",
      email: student.email ?? "", phone: student.phone ?? "", address: student.address ?? "",
      admission_date: student.admission_date, status: student.status,
    });
    setError(""); setModalOpen(true);
  }

  async function saveStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId) return;
    setSaving(true); setError(""); setNotice("");
    const payload = {
      admission_number: form.admission_number.trim(), first_name: form.first_name.trim(), last_name: form.last_name.trim(),
      middle_name: form.middle_name.trim() || null, gender: form.gender || null, date_of_birth: form.date_of_birth || null,
      email: form.email.trim() || null, phone: form.phone.trim() || null, address: form.address.trim() || null,
      admission_date: form.admission_date, status: form.status,
    };
    const result = editing
      ? await supabase.from("students").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).eq("school_id", schoolId)
      : await supabase.from("students").insert({ ...payload, school_id: schoolId });
    if (result.error) {
      setError(result.error.code === "23505" ? "That admission number is already in use in this school." : result.error.message);
      setSaving(false); return;
    }
    setModalOpen(false); setNotice(editing ? "Student record updated." : "Student registered successfully.");
    await loadStudents(); setSaving(false);
  }

  async function changeStatus(student: Student, status: string) {
    setError(""); setNotice("");
    const { error: updateError } = await supabase.from("students").update({ status, updated_at: new Date().toISOString() }).eq("id", student.id).eq("school_id", schoolId);
    if (updateError) setError(updateError.message);
    else { setNotice(`${fullName(student)} marked ${status}.`); await loadStudents(); }
  }

  if (!schoolId) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"><div className="flex items-center gap-2 font-semibold"><AlertCircle size={18}/> School profile required</div><p className="mt-2">Your signed-in account does not currently have a school_id in user_profiles. Student records cannot be loaded or created until that account is linked to a school.</p></div>;

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-sm font-medium text-brand">EduCore360 workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Students</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Register learners, maintain student records and manage their current status.</p></div>
      <button onClick={openNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"><Plus size={18}/> Register student</button>
    </div>

    {error && !modalOpen && <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0"/>{error}</div>}
    {notice && <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><Check size={17}/>{notice}<button onClick={() => setNotice("")} className="ml-auto"><X size={16}/></button></div>}

    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Total students" value={students.length} icon={<Users size={19}/>} />
      <StatCard label="Active students" value={activeCount} icon={<UserRound size={19}/>} />
      <StatCard label="Other statuses" value={inactiveCount} icon={<SlidersHorizontal size={19}/>} />
    </div>

    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
        <div><h2 className="font-semibold">Student directory</h2><p className="mt-1 text-xs text-muted">Showing records belonging to your school.</p></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, admission no..." className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand sm:w-64"/></div>
          <div className="relative"><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full appearance-none rounded-xl border border-line bg-white py-2.5 pl-3 pr-9 text-sm outline-none focus:border-brand sm:w-40"><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="transferred">Transferred</option></select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"/></div>
        </div>
      </div>
      {loading ? <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted"><Loader2 size={18} className="animate-spin"/>Loading student records...</div>
      : filtered.length === 0 ? <div className="p-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted"><Users size={22}/></div><h3 className="mt-4 font-semibold">{students.length ? "No matching students" : "No students registered yet"}</h3><p className="mt-1 text-sm text-muted">{students.length ? "Try changing your search or status filter." : "Register your first student to populate this directory."}</p>{!students.length && <button onClick={openNew} className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">Register first student</button>}</div>
      : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-canvas text-xs uppercase tracking-wide text-muted"><tr><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Admission no.</th><th className="px-5 py-3 font-semibold">Contact</th><th className="px-5 py-3 font-semibold">Admission date</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((student) => <tr key={student.id} className="hover:bg-[#fafcfb]"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-semibold text-brand">{student.first_name[0]}{student.last_name[0]}</div><div><p className="font-semibold">{fullName(student)}</p><p className="mt-0.5 text-xs text-muted">{student.gender || "Gender not specified"}</p></div></div></td><td className="px-5 py-4 font-medium">{student.admission_number}</td><td className="px-5 py-4"><p>{student.phone || "—"}</p><p className="mt-0.5 text-xs text-muted">{student.email || ""}</p></td><td className="px-5 py-4 text-muted">{prettyDate(student.admission_date)}</td><td className="px-5 py-4"><StatusPill status={student.status}/></td><td className="px-5 py-4"><div className="flex items-center justify-end gap-2"><button onClick={() => openEdit(student)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium hover:bg-canvas"><Edit2 size={14}/> Edit</button><select aria-label={`Change status for ${fullName(student)}`} value={student.status} onChange={(e) => void changeStatus(student, e.target.value)} className="max-w-28 rounded-lg border border-line bg-white px-2 py-2 text-xs"><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="transferred">Transferred</option></select></div></td></tr>)}</tbody></table></div>}
      <div className="border-t border-line px-5 py-3 text-xs text-muted">{filtered.length} of {students.length} student{students.length === 1 ? "" : "s"}</div>
    </section>

    {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) setModalOpen(false); }}><div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl"><div className="flex items-start justify-between border-b border-line p-5"><div><h2 className="text-xl font-semibold">{editing ? "Edit student record" : "Register a student"}</h2><p className="mt-1 text-sm text-muted">Enter the student's basic information below.</p></div><button onClick={() => setModalOpen(false)} disabled={saving} className="rounded-lg p-2 text-muted hover:bg-canvas"><X size={19}/></button></div>
      <form onSubmit={saveStudent} className="space-y-5 p-5"><div className="grid gap-4 sm:grid-cols-2"><Field label="Admission number" required><input required maxLength={80} value={form.admission_number} onChange={(e) => setForm({...form, admission_number:e.target.value})} className="form-input" placeholder="e.g. ECS/2026/001"/></Field><Field label="Admission date" required><input required type="date" value={form.admission_date} onChange={(e) => setForm({...form, admission_date:e.target.value})} className="form-input"/></Field><Field label="First name" required><input required value={form.first_name} onChange={(e) => setForm({...form, first_name:e.target.value})} className="form-input" placeholder="First name"/></Field><Field label="Last name" required><input required value={form.last_name} onChange={(e) => setForm({...form, last_name:e.target.value})} className="form-input" placeholder="Last name"/></Field><Field label="Middle name"><input value={form.middle_name} onChange={(e) => setForm({...form, middle_name:e.target.value})} className="form-input" placeholder="Middle name (optional)"/></Field><Field label="Gender"><select value={form.gender} onChange={(e) => setForm({...form, gender:e.target.value})} className="form-input"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></Field><Field label="Date of birth"><input type="date" value={form.date_of_birth} onChange={(e) => setForm({...form, date_of_birth:e.target.value})} className="form-input"/></Field><Field label="Phone number"><input type="tel" value={form.phone} onChange={(e) => setForm({...form, phone:e.target.value})} className="form-input" placeholder="Phone number"/></Field><Field label="Email address"><input type="email" value={form.email} onChange={(e) => setForm({...form, email:e.target.value})} className="form-input" placeholder="name@example.com"/></Field><Field label="Student status"><select value={form.status} onChange={(e) => setForm({...form, status:e.target.value})} className="form-input"><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="transferred">Transferred</option></select></Field><div className="sm:col-span-2"><Field label="Residential address"><textarea rows={2} value={form.address} onChange={(e) => setForm({...form, address:e.target.value})} className="form-input resize-y" placeholder="Student's residential address"/></Field></div></div>
      {error && <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
      <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row"><button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin"/>}{editing ? "Save changes" : "Register student"}</button></div>
      </form></div></div>}
  </div>;
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <div className="rounded-2xl border border-line bg-white p-5 shadow-soft"><div className="flex items-center justify-between"><p className="text-sm text-muted">{label}</p><span className="rounded-xl bg-emerald-50 p-2.5 text-brand">{icon}</span></div><p className="mt-3 text-3xl font-semibold tracking-tight">{value.toLocaleString()}</p></div>;
}
function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium">{label}{required && <span className="ml-1 text-red-600">*</span>}</span>{children}</label>;
}
function StatusPill({ status }: { status: string }) {
  const active = status?.toLowerCase() === "active";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{status || "unknown"}</span>;
}
