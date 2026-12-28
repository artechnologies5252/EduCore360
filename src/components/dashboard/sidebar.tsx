
"use client";

import { useState } from "react";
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

type SidebarProps = {
  roleNames: string[];
  isSuperAdmin: boolean;
  schoolId: string | null;
};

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

export default function Sidebar({
  roleNames,
  isSuperAdmin,
  schoolId,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [signingOut, setSigningOut] = useState(false);

  const normalizedRoles = roleNames.map((role) =>
    role.toLowerCase()
  );

  const workspaceNavigation = navigation.filter((item) =>
    item.roles.some((role) => normalizedRoles.includes(role))
  );

  // School administrators retain access to their school audit logs.
  if (
    !isSuperAdmin &&
    normalizedRoles.includes("school_admin")
  ) {
    workspaceNavigation.push({
      label: "Audit Logs",
      href: "/dashboard/audit-logs",
      icon: ClipboardList,
      roles: ["school_admin"],
    });
  }

  const visibleNavigation = isSuperAdmin
    ? platformNavigation
    : workspaceNavigation;

  async function signOut() {
    setSigningOut(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Sign out error:", error);
      setSigningOut(false);
    }
  }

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
          {isSuperAdmin
            ? "Platform Administration"
            : "School Workspace"}
        </p>

        {visibleNavigation.map((item) => {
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
        })}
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
