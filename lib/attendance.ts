import type { AttendanceCounts } from "./types";

/**
 * Mirror of the backend's single attendance-rate rule (backend/src/modules/attendance/services/rate.ts):
 * LATE and HALF_DAY count as attended; EXCUSED is neither present nor held against the student.
 */
export function attendanceRate(c: AttendanceCounts): number | null {
  const total = Object.values(c).reduce((a, b) => a + (b ?? 0), 0);
  const counted = total - (c.EXCUSED ?? 0);
  return counted ? Math.round((((c.PRESENT ?? 0) + (c.LATE ?? 0) + (c.HALF_DAY ?? 0)) / counted) * 1000) / 10 : null;
}

export function sumCounts(list: AttendanceCounts[]): AttendanceCounts {
  const out: AttendanceCounts = {};
  for (const c of list) for (const [k, v] of Object.entries(c) as [keyof AttendanceCounts, number | undefined][]) out[k] = (out[k] ?? 0) + (v ?? 0);
  return out;
}
