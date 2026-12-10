import NepaliDate from "nepali-date-converter";

/** Bikram Sambat months as Nepal's schools write them in English. */
export const BS_MONTHS = ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Asoj", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"] as const;

export type BsDate = { year: number; month: number; date: number }; // month 0-11

/**
 * The BS date of a calendar day (its local year/month/day, so time zones can't shift it).
 * null outside the package's table (BS 2000-2099, roughly AD 1943-2043).
 */
export function toBs(d: Date): BsDate | null {
  try {
    const { year, month, date } = new NepaliDate(new Date(d.getFullYear(), d.getMonth(), d.getDate())).getBS();
    return { year, month, date };
  } catch {
    return null;
  }
}

/** "28 Mangsir 2083", or "" when out of range. */
export function formatBsDay(d: Date): string {
  const bs = toBs(d);
  return bs ? `${bs.date} ${BS_MONTHS[bs.month]} ${bs.year}` : "";
}
