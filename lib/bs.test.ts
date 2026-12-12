import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBsDay, toBs } from "./bs.ts";
import { formatDateIn } from "./dates.ts";

test("BS display keeps each pattern's layout; month-only and numeric patterns stay AD", () => {
  const d = new Date(2023, 3, 14, 9, 5); // 1 Baisakh 2080, a Friday
  assert.equal(formatDateIn(d, "d MMM yyyy", "BS"), "1 Baisakh 2080");
  assert.equal(formatDateIn(d, "EEE d MMM", "BS"), "Fri 1 Baisakh");
  assert.equal(formatDateIn(d, "EEEE, d MMMM yyyy", "BS"), "Friday, 1 Baisakh 2080");
  assert.equal(formatDateIn(d, "d MMM yyyy · HH:mm", "BS"), "1 Baisakh 2080 · 09:05");
  assert.equal(formatDateIn(d, "MMMM yyyy", "BS"), "April 2023", "heads an AD month grid");
  assert.equal(formatDateIn(d, "yyyy-MM-dd", "BS"), "2023-04-14", "API value");
  assert.equal(formatDateIn(d, "EEEE", "BS"), "Friday");
  assert.equal(formatDateIn(d, "d MMM yyyy", "AD"), "14 Apr 2023");
  assert.equal(formatDateIn(new Date(1900, 0, 1), "d MMM yyyy", "BS"), "1 Jan 1900", "out of range falls back to AD");
});

// Anchors from public records, independent of the package's table.
test("converts known AD dates to Bikram Sambat", () => {
  const day = (y: number, m: number, d: number) => formatBsDay(new Date(y, m - 1, d));
  assert.equal(day(2023, 4, 14), "1 Baisakh 2080", "New Year 2080");
  assert.equal(day(2024, 4, 13), "1 Baisakh 2081", "New Year 2081");
  assert.equal(day(2025, 4, 14), "1 Baisakh 2082", "New Year 2082");
  assert.equal(day(2015, 9, 20), "3 Asoj 2072", "Constitution Day");
  assert.equal(day(2008, 5, 28), "15 Jestha 2065", "Republic Day");
  assert.equal(toBs(new Date(1900, 0, 1)), null, "outside the table");
});

test("uses the calendar day whatever the time of day", () => {
  assert.equal(formatBsDay(new Date(2023, 3, 14, 0, 0)), "1 Baisakh 2080");
  assert.equal(formatBsDay(new Date(2023, 3, 14, 23, 59)), "1 Baisakh 2080");
});
