"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  LogOut,
  LayoutDashboard,
  Building2,
  Users,
  ShieldCheck,
  CreditCard,
  Receipt,
  Settings,
  ClipboardList,
  LockKeyhole,
} from "lucide-react";

import { navigation, product } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/client";

type UserRole = "super_admin" | "school_admin" | "other";

const platformNavigation = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
    available: true,
  },
  {
    label: "Schools",
    href: "/dashboard/schools",
    icon: Building2,
    available: true,
  },
  {
    label: "School Administrators",
    href: "/dashboard/school-administrators",
    icon: Users,
    available: true,
  },
  {
    label: "Users & Roles",
    href: "/dashboard/users-roles",
    icon: ShieldCheck,
    available: true,
  },
  {
    label: "Subscription Plans",
    href: "/dashboard/subscriptions",
    icon: CreditCard,
    available: true,
  },
  {
    label: "Payments & Billing",
    href: "/dashboard/billing",
    icon: Receipt,
    available: true,
  },
  {
    label: "Audit Logs",
    href: "/dashboard/audit-logs",
    icon: ClipboardList,
    available: true,
  },
  {
    label: "Platform Settings",
    href: "/dashboard/platform-settings",
    icon: Settings,
    available: true,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [role, setRole] = useState<UserRole | null>(null);
  const [roleNames, setRoleNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadRole() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (profileError || !profile) {
          throw new Error("Unable to load user profile.");
        }

        const { data: assignments, error: assignmentError } =
          await supabase
            .from("user_roles")
            .select("role_id")
            .eq("user_id", profile.id);

        if (assignmentError) {
          throw new Error("Unable to load user roles.");
        }

        const roleIds = (assignments ?? []).map(
          (assignment) => assignment.role_id
        );

        const { data: roles, error: rolesError } =
          roleIds.length > 0
            ? await supabase
                .from("roles")
                .select("name")
                .in("id", roleIds)
            : { data: [], error: null };

        if (rolesError) {
          throw new Error("Unable to verify user roles.");
        }

        const roleNames = (roles ?? []).map((item) => item.name);

        const detectedRole: UserRole = roleNames.includes("super_admin")
          ? "super_admin"
          : roleNames.includes("school_admin")
            ? "school_admin"
            : "other";

        if (mounted) {
          setRole(detectedRole);
          setRoleNames(roleNames.map((name) => String(name).toLowerCase()));
        }
      } catch (error) {
        console.error("Sidebar role loading error:", error);

        if (mounted) {
          setRole("other");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadRole();

    return () => {
      mounted = false;
    };
  }, [router]);

  async function signOut() {
    setSigningOut(true);

    try {
      const supabase = createClient();
      await supabase.auth.signOut();

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Sign out error:", error);
      setSigningOut(false);
    }
  }

  const isSuperAdmin = role === "super_admin";

  return (
    <aside className="flex h-full w-72 flex-col border-r border-line bg-white">
      <div className="border-b border-line px-6 py-6">
        <div className="text-xl font-bold tracking-tight">
          EduCore<span className="text-brand">360</span>
        </div>

        <p className="mt-1 text-xs text-muted">
          {product.subtitle}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-muted">
          {isSuperAdmin ? "Platform Administration" : "Workspace"}
        </p>

        {loading ? (
          <p className="px-3 py-4 text-xs text-muted">
            Loading workspace...
          </p>
        ) : isSuperAdmin ? (
          platformNavigation.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                pathname.startsWith(item.href + "/"));

            const Icon = item.icon;

            if (!item.available) {
              return (
                <div
                  key={item.href}
                  title="This module will be activated during platform development."
                  className="flex cursor-not-allowed items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-400"
                >
                  <span className="flex items-center gap-3">
                    <Icon size={18} strokeWidth={1.8} />
                    {item.label}
                  </span>

                  <LockKeyhole size={13} />
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-brand-soft font-semibold text-brand-dark"
                    : "text-slate-600 hover:bg-canvas hover:text-ink"
                }`}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })
        ) : (
          [...navigation.filter((item) => item.href !== "/dashboard/finance" || roleNames.includes("bursar")), ...(role === "school_admin" ? [{ label: "Audit Logs", href: "/dashboard/audit-logs", icon: ClipboardList }] : [])].map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                pathname.startsWith(item.href + "/"));

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-brand-soft font-semibold text-brand-dark"
                    : "text-slate-600 hover:bg-canvas hover:text-ink"
                }`}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })
        )}
      </nav>

      <div className="border-t border-line p-3">
        <button
          onClick={signOut}
          disabled={signingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 hover:bg-canvas disabled:opacity-50"
        >
          <LogOut size={18} />
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </aside>
  );
}
