import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMonth, formatNumber, formatRate } from "./format.ts";
import { attendanceRate, sumCounts } from "./attendance.ts";

test("formats numbers, rates and months the way the dashboard shows them", () => {
  assert.equal(formatNumber(150000), "1,50,000");
  assert.equal(formatRate(92.5), "92.5%");
  assert.equal(formatRate(null), "—");
  assert.equal(formatMonth("2026-04"), "Apr");
});

test("attendance rate matches the backend rule", () => {
  assert.equal(attendanceRate({ PRESENT: 8, LATE: 1, ABSENT: 1, EXCUSED: 5 }), 90);
  assert.equal(attendanceRate({ EXCUSED: 3 }), null);
  assert.deepEqual(sumCounts([{ PRESENT: 2 }, { PRESENT: 1, ABSENT: 1 }]), { PRESENT: 3, ABSENT: 1 });
});
