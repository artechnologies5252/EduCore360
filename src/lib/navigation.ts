
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  UserRoundCog,
  CalendarCheck,
  ClipboardList,
  BookOpenCheck,
  Wallet,
  ReceiptText,
  CalendarDays,
  Megaphone,
  Bell,
  Settings,
  School,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: readonly string[];
};

export const navigation: NavigationItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "staff",
      "bursar",
      "student",
      "parent",
      "librarian",
    ],
  },
  {
    label: "Students",
    href: "/dashboard/students",
    icon: GraduationCap,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "staff",
    ],
  },
  {
    label: "Parents & Guardians",
    href: "/dashboard/guardians",
    icon: Users,
    roles: ["school_admin", "principal", "vice_principal"],
  },
  {
    label: "Teachers",
    href: "/dashboard/teachers",
    icon: UserRoundCog,
    roles: ["school_admin", "principal", "vice_principal"],
  },
  {
    label: "Classes & Subjects",
    href: "/dashboard/academics",
    icon: BookOpenCheck,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
    ],
  },
  {
    label: "Attendance",
    href: "/dashboard/attendance",
    icon: CalendarCheck,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "student",
      "parent",
    ],
  },
  {
    label: "Examinations & Results",
    href: "/dashboard/results",
    icon: ClipboardList,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "student",
      "parent",
    ],
  },
  {
    label: "Fees & Payments",
    href: "/dashboard/finance",
    icon: Wallet,
    roles: [
      "school_admin",
      "principal",
      "bursar",
      "student",
      "parent",
    ],
  },
  {
    label: "Assignments",
    href: "/dashboard/assignments",
    icon: ReceiptText,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "student",
      "parent",
    ],
  },
  {
    label: "Timetable",
    href: "/dashboard/timetable",
    icon: CalendarDays,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "student",
      "parent",
      "staff",
    ],
  },
  {
    label: "Announcements",
    href: "/dashboard/announcements",
    icon: Megaphone,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "staff",
      "bursar",
      "student",
      "parent",
      "librarian",
    ],
  },
  {
    label: "Notifications",
    href: "/dashboard/notifications",
    icon: Bell,
    roles: [
      "school_admin",
      "principal",
      "vice_principal",
      "teacher",
      "staff",
      "bursar",
      "student",
      "parent",
      "librarian",
    ],
  },
  {
    label: "Staff & Roles",
    href: "/dashboard/staff",
    icon: Users,
    roles: ["school_admin", "principal"],
  },
  {
    label: "School Settings",
    href: "/dashboard/settings",
    icon: Settings,
    roles: ["school_admin"],
  },
];

export const product = {
  name: "EduCore360",
  subtitle: "School Management System",
  icon: School,
};
