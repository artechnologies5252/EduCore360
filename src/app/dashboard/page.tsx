
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  GraduationCap,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const metrics = [
  {
    label: "Total students",
    value: "—",
    note: "Student records",
    icon: GraduationCap,
  },
  {
    label: "Teaching staff",
    value: "—",
    note: "Staff directory",
    icon: Users,
  },
  {
    label: "Attendance today",
    value: "—",
    note: "Attendance records",
    icon: BookOpen,
  },
  {
    label: "Fees collected",
    value: "—",
    note: "Finance overview",
    icon: Wallet,
  },
];

export default async function DashboardPage() {
  const supabase = await createClient();

  // Verify authenticated user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Find the user's profile using the Auth ID
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("id, first_name, last_name, school_id, status")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("Unable to load your administrator profile.");
  }

  if (!profile) {
    return (
      <div className="rounded-2xl border border-line bg-white p-8">
        <h1 className="text-2xl font-semibold">
          Profile not found
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your authenticated account does not yet have a linked
          EduCore360 profile. Please contact the platform administrator.
        </p>
      </div>
    );
  }

  if (profile.status !== "active") {
    return (
      <div className="rounded-2xl border border-line bg-white p-8">
        <h1 className="text-2xl font-semibold">
          Account unavailable
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your account is not currently active. Please contact
          the platform administrator.
        </p>
      </div>
    );
  }

  // Load assigned roles
  const { data: assignments, error: roleError } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", profile.id);

  if (roleError) {
    throw new Error("Unable to load your assigned roles.");
  }

  const roleIds = (assignments ?? []).map((item) => item.role_id);

  let roleNames: string[] = [];

  if (roleIds.length > 0) {
    const { data: roles, error: rolesError } = await supabase
      .from("roles")
      .select("name")
      .in("id", roleIds);

    if (rolesError) {
      throw new Error("Unable to verify your access permissions.");
    }

    roleNames = (roles ?? []).map((role) => role.name);
  }

  const isSuperAdmin = roleNames.includes("super_admin");
  const isSchoolAdmin = roleNames.includes("school_admin");
  const isPrincipal = roleNames.includes("principal");
  const isVicePrincipal = roleNames.includes("vice_principal");
  const isTeacher = roleNames.includes("teacher");

  // TEMPORARY DIAGNOSTIC: remove after identifying the issue.
  console.log("[EduCore360 Dashboard Diagnostic]", {
    authUserId: user.id,
    profileId: profile.id,
    profileStatus: profile.status,
    schoolId: profile.school_id,
    roleIds,
    roleNames,
    isTeacher,
    isSchoolAdmin,
    isPrincipal,
    isVicePrincipal,
    isSuperAdmin,
  });

  // Platform-wide administrator dashboard
  if (isSuperAdmin) {
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-brand">
              Platform administration
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Administration Console
            </h1>

            <p className="mt-2 text-sm text-muted">
              Welcome, {profile.first_name} {profile.last_name}.
              Manage the EduCore360 platform.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-xs font-medium text-emerald-700">
            <ShieldCheck size={16} />
            SUPER ADMINISTRATOR
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Registered schools",
              value: "0",
              note: "No schools registered yet",
              icon: Building2,
            },
            {
              label: "Platform users",
              value: "1",
              note: "Administrator account created",
              icon: Users,
            },
            {
              label: "Active schools",
              value: "0",
              note: "Awaiting school registration",
              icon: GraduationCap,
            },
            {
              label: "Platform status",
              value: "Active",
              note: "Authentication operational",
              icon: ShieldCheck,
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-line bg-white p-5 shadow-soft"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted">
                    {item.label}
                  </span>

                  <span className="rounded-xl bg-brand-soft p-2 text-brand">
                    <Icon size={19} />
                  </span>
                </div>

                <p className="mt-5 text-3xl font-semibold">
                  {item.value}
                </p>

                <p className="mt-1 text-xs text-muted">
                  {item.note}
                </p>
              </div>
            );
          })}
        </section>

        <section className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-soft">
            <h2 className="font-semibold">
              Platform setup
            </h2>

            <p className="mt-1 text-sm text-muted">
              Complete these essential steps to launch EduCore360.
            </p>

            <div className="mt-6 space-y-5">
              {[
                "Create and configure the first school",
                "Configure academic sessions and terms",
                "Set up school administrators and staff",
                "Activate student management and admissions",
                "Configure fees, examinations and results",
              ].map((item, index) => (
                <div key={item} className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                    {index + 1}
                  </span>

                  <p className="pt-1 text-sm text-slate-700">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-brand-dark p-6 text-white shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-200">
              EduCore360
            </p>

            <h2 className="mt-4 text-2xl font-semibold">
              One platform. Every school workflow.
            </h2>

            <p className="mt-3 text-sm leading-6 text-emerald-50/80">
              Manage schools, administrators, academic operations
              and the entire EduCore360 ecosystem from one central console.
            </p>

            <div className="mt-7 rounded-xl border border-white/15 bg-white/10 p-4 text-sm">
              Platform security is enforced through Supabase
              authentication, database permissions and row-level security.
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Route teachers directly to the existing Teacher Console.
  // School leadership accounts retain access to the normal dashboard.
  const hasSchoolLeadershipRole =
    isSchoolAdmin || isPrincipal || isVicePrincipal;

  if (isTeacher && !hasSchoolLeadershipRole) {
    redirect("/dashboard/results");
  }

  // School administrator and other school workspace users
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand">
            School workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Overview
          </h1>

          <p className="mt-2 text-sm text-muted">
            Welcome to EduCore360. Your school operations at a glance.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white px-4 py-2 text-xs text-muted">
          School connection:{" "}
          {profile.school_id ? "Profile linked" : "Awaiting school profile"}
        </div>
      </div>

      {!isSchoolAdmin && (
        <div className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
          Your assigned role does not include school administrator privileges.
          Available features depend on your assigned permissions.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-line bg-white p-5 shadow-soft"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">
                  {item.label}
                </span>

                <span className="rounded-xl bg-brand-soft p-2 text-brand">
                  <Icon size={19} />
                </span>
              </div>

              <p className="mt-5 text-3xl font-semibold">
                {item.value}
              </p>

              <p className="mt-1 text-xs text-muted">
                {item.note}
              </p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-line bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Getting started</h2>
            <p className="mt-1 text-sm text-muted">
              Configure your school workspace and academic essentials.
            </p>
          </div>

          <ArrowUpRight className="text-muted" size={20} />
        </div>
      </section>
    </div>
  );
}
