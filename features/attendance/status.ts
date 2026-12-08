import type { AttendanceStatus } from "@/lib/types";

/** One place for how each status looks, reads and is typed. `key` is the keyboard shortcut in the register.
 *  Present is plain ink, like a pen tick in a paper register; only the exceptions carry colour. */
export const STATUS: Record<AttendanceStatus, { label: string; short: string; key: string; active: string; text: string }> = {
  PRESENT: { label: "Present", short: "P", key: "p", active: "bg-foreground text-canvas", text: "text-foreground" },
  ABSENT: { label: "Absent", short: "A", key: "a", active: "bg-danger text-canvas", text: "text-danger" },
  LATE: { label: "Late", short: "L", key: "l", active: "bg-warning text-canvas", text: "text-warning" },
  HALF_DAY: { label: "Half day", short: "H", key: "h", active: "bg-warning text-canvas", text: "text-warning" },
  EXCUSED: { label: "Excused", short: "E", key: "e", active: "bg-info text-canvas", text: "text-info" },
};

export const ORDER: AttendanceStatus[] = ["PRESENT", "ABSENT", "LATE", "HALF_DAY", "EXCUSED"];

export const statusForKey = (key: string) => ORDER.find((s) => STATUS[s].key === key.toLowerCase());
