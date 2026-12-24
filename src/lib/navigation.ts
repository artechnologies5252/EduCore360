import {
  LayoutDashboard, GraduationCap, Users, UserRoundCog, CalendarCheck,
  ClipboardList, BookOpenCheck, Wallet, ReceiptText, CalendarDays,
  Megaphone, Bell, Settings, School
} from "lucide-react";

export const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Students", href: "/dashboard/students", icon: GraduationCap },
  { label: "Parents & Guardians", href: "/dashboard/guardians", icon: Users },
  { label: "Teachers", href: "/dashboard/teachers", icon: UserRoundCog },
  { label: "Classes & Subjects", href: "/dashboard/academics", icon: BookOpenCheck },
  { label: "Attendance", href: "/dashboard/attendance", icon: CalendarCheck },
  { label: "Examinations & Results", href: "/dashboard/results", icon: ClipboardList },
  { label: "Fees & Payments", href: "/dashboard/finance", icon: Wallet },
  { label: "Assignments", href: "/dashboard/assignments", icon: ReceiptText },
  { label: "Timetable", href: "/dashboard/timetable", icon: CalendarDays },
  { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "Staff & Roles", href: "/dashboard/staff", icon: Users },
  { label: "School Settings", href: "/dashboard/settings", icon: Settings }
] as const;

export const product = { name: "EduCore360", subtitle: "School Management System", icon: School };
