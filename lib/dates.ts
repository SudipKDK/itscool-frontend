import { format, formatDistanceToNow, isValid, parseISO } from "date-fns";
import { BS_MONTHS, toBs } from "./bs.ts";

export type Calendar = "AD" | "BS";
const CALENDAR_KEY = "itscool.calendar";

/** Each person's choice, kept in this browser; read once at load (Settings reloads the page on change). */
let calendar: Calendar = (() => {
  try {
    return typeof window !== "undefined" && localStorage.getItem(CALENDAR_KEY) === "BS" ? "BS" : "AD";
  } catch {
    return "AD"; // private browsing
  }
})();

export const getCalendar = () => calendar;

export function setCalendar(c: Calendar) {
  calendar = c;
  try {
    localStorage.setItem(CALENDAR_KEY, c);
  } catch {
    // private browsing: applies to this page only
  }
}

/**
 * date-fns pattern -> the same layout in Bikram Sambat. Only patterns naming a day and a month convert:
 * month-only labels ("MMMM yyyy") head AD month grids, and numeric ones ("yyyy-MM-dd") are values for the API.
 */
function formatIn(d: Date, pattern: string, cal: Calendar): string {
  const bs = cal === "BS" && /MMM/.test(pattern) && /(^|[^E])d/.test(pattern) ? toBs(d) : null;
  if (!bs) return format(d, pattern);
  return pattern.replace(/EEEE|EEE|MMMM|MMM|yyyy|dd|d|HH|mm|[^EMydHm]+/g, (t) => {
    if (t.startsWith("M")) return BS_MONTHS[bs.month];
    if (t === "yyyy") return String(bs.year);
    if (t === "dd") return String(bs.date).padStart(2, "0");
    if (t === "d") return String(bs.date);
    return /^(EEEE|EEE|HH|mm)$/.test(t) ? format(d, t) : t;
  });
}

/** For tests: format with an explicit calendar. */
export const formatDateIn = (value: Date, pattern: string, cal: Calendar) => formatIn(value, pattern, cal);

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  const parsed = parseISO(value);
  if (isValid(parsed)) return parsed;
  const fallback = new Date(value);
  return isValid(fallback) ? fallback : null;
}

export function formatDate(value: string | Date | null | undefined, pattern = "d MMM yyyy"): string {
  const d = toDate(value);
  return d ? formatIn(d, pattern, calendar) : "—";
}

export function formatDateTime(value: string | Date | null | undefined): string {
  return formatDate(value, "d MMM yyyy · HH:mm");
}

export function formatRelative(value: string | Date | null | undefined): string {
  const d = toDate(value);
  return d ? formatDistanceToNow(d, { addSuffix: true }) : "—";
}

export function todayIso(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return format(d, "yyyy-MM-dd");
}

export function toInputDate(value: string | Date | null | undefined): string {
  const d = toDate(value);
  return d ? format(d, "yyyy-MM-dd") : "";
}
