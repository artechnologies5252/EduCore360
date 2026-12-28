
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
} from "lucide-react";

import { navigation, product } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/client";

type UserRole = "super_admin" | "school_admin" | "other";

const platformNavigation = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Schools",
    href: "/dashboard/schools",
    icon: Building2,
  },
  {
    label: "School Administrators",
    href: "/dashboard/school-administrators",
    icon: Users,
  },
  {
    label: "Users & Roles",
    href: "/dashboard/users-roles",
    icon: ShieldCheck,
  },
  {
    label: "Subscription Plans",
    href: "/dashboard/subscriptions",
    icon: CreditCard,
  },
  {
    label: "Payments & Billing",
    href: "/dashboard/billing",
    icon: Receipt,
  },
  {
    label: "Audit Logs",
    href: "/dashboard/audit-logs",
    icon: ClipboardList,
  },
  {
    label: "Platform Settings",
    href: "/dashboard/platform-settings",
    icon: Settings,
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

        // Primary check: use the existing database security function.
        const {
          data: superAdminResult,
          error: superAdminError,
        } = await supabase.rpc("is_super_admin");

        if (!superAdminError && superAdminResult === true) {
          if (mounted) {
            setRole("super_admin");
            setRoleNames(["super_admin"]);
          }
          return;
        }

        // If not Super Admin, retrieve the user's other role assignments.
        const { data: profile, error: profileError } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (profileError || !profile) {
          throw new Error(
            superAdminError
              ? `Role verification failed: ${superAdminError.message}`
              : "Unable to load user profile or verify Super Admin access."
          );
        }

        const { data: assignments, error: assignmentError } =
          await supabase
            .from("user_roles")
            .select("role_id")
            .eq("user_id", profile.id);

        if (assignmentError) {
          throw new Error(
            `Unable to load user roles: ${assignmentError.message}`
          );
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
          throw new Error(
            `Unable to verify user roles: ${rolesError.message}`
          );
        }

        const names = (roles ?? []).map((item) =>
          String(item.name).toLowerCase()
        );

        const detectedRole: UserRole = names.includes("super_admin")
          ? "super_admin"
          : names.includes("school_admin")
            ? "school_admin"
            : "other";

        if (mounted) {
          setRole(detectedRole);
          setRoleNames(names);
        }
      } catch (error) {
        console.error("Sidebar role loading error:", error);

        if (mounted) {
          setRole("other");
          setRoleNames([]);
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

  const workspaceNavigation = [
    ...navigation.filter(
      (item) =>
        item.href !== "/dashboard/finance" ||
        roleNames.includes("bursar")
    ),
    ...(role === "school_admin"
      ? [
          {
            label: "Audit Logs",
            href: "/dashboard/audit-logs",
            icon: ClipboardList,
          },
        ]
      : []),
  ];

  const visibleNavigation = isSuperAdmin
    ? platformNavigation
    : workspaceNavigation;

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
        ) : (
          visibleNavigation.map((item) => {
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
