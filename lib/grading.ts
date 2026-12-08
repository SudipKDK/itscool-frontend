import type { GradeBand } from "./types";

/**
 * Mirror of backend/src/modules/exam/services/grading.ts, so previews match the official report card:
 * percentages to two decimals; the band is the one with the highest minimum the percentage reaches.
 */
const round2 = (n: number) => Math.round(n * 100) / 100;

export const percentOf = (obtained: number, max: number): number | null => (max > 0 ? round2((obtained / max) * 100) : null);

export function bandFor(percent: number | null, bands: GradeBand[]): GradeBand | null {
  if (percent === null) return null;
  return [...bands].sort((a, b) => b.minPercent - a.minPercent).find((b) => percent >= b.minPercent) ?? null;
}

/** "45", "45.5", "ab" (absent) or "" (not entered) -> a mark, null (absent), undefined (blank), or an error message. */
export function parseMark(raw: string, max: number): { value: number | null | undefined; error?: string } {
  const s = raw.trim().toLowerCase();
  if (s === "") return { value: undefined };
  if (s === "a" || s === "ab" || s === "abs" || s === "absent") return { value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { value: undefined, error: "Use a number (up to 2 decimals) or AB" };
  const n = Number(s);
  if (n > max) return { value: undefined, error: `Out of ${max}` };
  return { value: n };
}
