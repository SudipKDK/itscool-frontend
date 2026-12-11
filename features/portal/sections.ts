/** The family portal's pages (/my/<section>) and the permission each needs. */
export const PORTAL_SECTIONS = {
  homework: { title: "Homework", permission: "assignment.read" },
  results: { title: "Results", permission: "grade.read" },
  attendance: { title: "Attendance", permission: "attendance.read" },
  timetable: { title: "Timetable", permission: "timetable.read" },
  fees: { title: "Fees", permission: "fee.read" },
  documents: { title: "Documents", permission: "document.read" },
} as const;

export type PortalSection = keyof typeof PORTAL_SECTIONS;

export const isPortalSection = (s: string): s is PortalSection => Object.hasOwn(PORTAL_SECTIONS, s);
