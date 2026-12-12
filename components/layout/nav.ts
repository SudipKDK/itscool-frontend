import {
  ArrowRightLeft,
  Award,
  CalendarCheck2,
  FolderOpen,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  Home,
  Layers,
  Megaphone,
  Library,
  Bus,
  MessageSquare,
  FileText,
  Receipt,
  Settings,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  UsersRound,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** What a nav item may depend on. Visibility follows the backend's permissions, never role names. */
export type NavContext = {
  can: (permission: string) => boolean;
  inSchool: boolean;
  superAdmin: boolean;
};

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Extra words the command palette matches on. */
  keywords?: string;
  badge?: "notifications" | "announcements" | "messages";
  /** Exact-match only (parents of other items, like /finance). */
  exact?: boolean;
  show: (c: NavContext) => boolean;
};

export type NavGroup = { title: string; items: NavItem[] };

const school = (permission: string) => (c: NavContext) => c.inSchool && c.can(permission);
// Families (students, guardians): they can read their own records but never list the school's students.
const family = (permission: string) => (c: NavContext) => school(permission)(c) && !c.can("student.list");
const isTeacher = (c: NavContext) => c.inSchool && !c.can("user.list") && c.can("attendance.create");

export const NAV: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: Home, keywords: "home today overview", exact: true, show: () => true },
      { href: "/my-classes", label: "My classes", icon: BookOpen, keywords: "teaching sections", show: isTeacher },
      { href: "/notifications", label: "Notifications", icon: Bell, badge: "notifications", keywords: "inbox alerts", show: school("school.read") },
      { href: "/announcements", label: "Notices", icon: Megaphone, badge: "announcements", keywords: "announcements news circular", show: school("announcement.list") },
      { href: "/messages", label: "Messages", icon: MessageSquare, badge: "messages", keywords: "chat parents families conversation", show: school("message.read") },
      { href: "/templates", label: "Message templates", icon: FileText, keywords: "sms email wording alerts", show: school("template.read") },
    ],
  },
  {
    title: "My school",
    items: [
      { href: "/my/homework", label: "Homework", icon: FolderKanban, keywords: "assignments hand in submit", show: family("assignment.read") },
      { href: "/my/results", label: "Results", icon: Award, keywords: "exams marks grades report card", show: family("grade.read") },
      { href: "/my/attendance", label: "Attendance", icon: CalendarCheck2, keywords: "present absent days", show: family("attendance.read") },
      { href: "/my/timetable", label: "Timetable", icon: CalendarClock, keywords: "schedule classes lessons week", show: family("timetable.read") },
      { href: "/my/fees", label: "Fees", icon: Receipt, keywords: "invoices receipts pay balance", show: family("fee.read") },
      { href: "/my/documents", label: "Documents", icon: FolderOpen, keywords: "certificates files", show: family("document.read") },
    ],
  },
  {
    title: "Academics",
    items: [
      { href: "/setup", label: "Academic setup", icon: Sliders, keywords: "years terms grades subjects rooms periods", show: school("academicYear.create") },
      { href: "/sections", label: "Classes & sections", icon: Layers, keywords: "class roster subjects", show: school("classroom.list") },
      { href: "/timetable", label: "Timetable", icon: CalendarClock, keywords: "schedule periods", show: school("timetable.list") },
      { href: "/attendance", label: "Attendance", icon: ClipboardCheck, keywords: "register present absent", show: school("attendance.create") },
      { href: "/exams", label: "Exams & marks", icon: FileCheck2, keywords: "results grades report card", show: school("grade.list") },
      { href: "/assignments", label: "Homework", icon: FolderKanban, keywords: "assignments submissions", show: school("assignment.list") },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/admissions", label: "Admissions", icon: UserPlus, keywords: "enquiry application new students intake", show: school("admission.list") },
      { href: "/students", label: "Students", icon: GraduationCap, keywords: "pupils admission", show: school("student.list") },
      { href: "/guardians", label: "Guardians", icon: UsersRound, keywords: "parents family", show: school("guardian.list") },
      { href: "/teachers", label: "Staff", icon: UserCheck, keywords: "teachers employees", show: school("teacher.list") },
      { href: "/enrollments", label: "Enrollments", icon: ArrowRightLeft, keywords: "enrollments transfer promote", show: school("enrollment.list") },
    ],
  },
  {
    title: "Finance",
    items: [
      { href: "/finance", label: "Invoices & payments", icon: Receipt, keywords: "fees receipts record payment", exact: true, show: school("fee.list") },
      { href: "/finance/setup", label: "Fee structure", icon: Wallet, keywords: "price list categories", show: school("fee.create") },
      { href: "/finance/reports", label: "Dues & collections", icon: FileSpreadsheet, keywords: "outstanding dues reminders collection report", show: school("fee.list") },
    ],
  },
  {
    title: "Services",
    items: [
      { href: "/library", label: "Library", icon: Library, keywords: "books loans issue return", show: school("library.read") },
      { href: "/transport", label: "Transport", icon: Bus, keywords: "bus routes vehicles stops", show: school("transport.read") },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/reports", label: "Analytics & exports", icon: BarChart3, keywords: "reports csv", show: school("report.read") },
      { href: "/members", label: "Members & roles", icon: Users, keywords: "users permissions invite", show: school("user.list") },
      { href: "/audit", label: "Audit log", icon: ShieldCheck, keywords: "history activity", show: school("audit.list") },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/platform", label: "Platform overview", icon: Building2, keywords: "super admin", exact: true, show: (c) => c.superAdmin },
      { href: "/platform/schools", label: "All schools", icon: Building2, keywords: "tenants suspend", show: (c) => c.superAdmin },
    ],
  },
  {
    title: "Account",
    items: [{ href: "/settings", label: "Settings", icon: Settings, keywords: "profile password branding school", show: () => true }],
  },
];

export function visibleNav(c: NavContext): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.show(c)) })).filter((g) => g.items.length);
}

export const isActive = (item: NavItem, pathname: string) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
