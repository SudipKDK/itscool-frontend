/** Locale-aware formatting through Intl, in one place so switching locale (or adding Nepali) is one change. */
import { formatDate, getCalendar } from "./dates.ts";

export const LOCALE = "en-IN"; // South Asian digit grouping (1,50,000), matching npr() in lib/money.ts

const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 1 });
const longDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortMonth = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

export const formatNumber = (n: number) => integer.format(n);
/** "1 teacher", "2 teachers". */
export const plural = (n: number, word: string) => `${formatNumber(n)} ${n === 1 ? word : `${word}s`}`;

/** 92.5 -> "92.5%"; null -> "—". Takes a 0-100 value, as the API returns rates. */
export const formatRate = (rate: number | null | undefined) => (rate === null || rate === undefined ? "—" : percent.format(rate / 100));

/** "Wednesday, 3 December 2026", or "Wednesday, 18 Mangsir 2083" when the person reads dates in BS. */
export const formatLongDate = (d: Date) => (getCalendar() === "BS" ? formatDate(d, "EEEE, d MMMM yyyy") : longDate.format(d));

/** "2026-04" or "2026-04-01" -> "Apr" */
export const formatMonth = (isoMonth: string) => shortMonth.format(new Date(`${isoMonth.slice(0, 7)}-01T00:00:00Z`));

/** A browser's user-agent string as people say it: "Chrome on Windows". Order matters (Edge says Chrome, Android says Linux). */
export function describeClient(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /^curl\//.test(ua) ? "curl" : "A browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iPhone or iPad" : /Mac OS X/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : null;
  return os ? `${browser} on ${os}` : browser;
}

/** A teacher's name if they've given one, otherwise their login email. */
export const teacherName = (t: { firstName?: string | null; lastName?: string | null; user: { email: string } }) =>
  [t.firstName, t.lastName].filter(Boolean).join(" ") || t.user.email;
