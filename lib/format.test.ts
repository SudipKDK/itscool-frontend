import { test } from "node:test";
import assert from "node:assert/strict";
import { describeClient, formatMonth, formatNumber, formatRate, plural } from "./format.ts";
import { attendanceRate, sumCounts } from "./attendance.ts";

test("formats numbers, rates and months the way the dashboard shows them", () => {
  assert.equal(formatNumber(150000), "1,50,000");
  assert.equal(formatRate(92.5), "92.5%");
  assert.equal(formatRate(null), "—");
  assert.equal(formatMonth("2026-04"), "Apr");
  assert.deepEqual([plural(1, "teacher"), plural(0, "section"), plural(1500, "student")], ["1 teacher", "0 sections", "1,500 students"]);
});

test("attendance rate matches the backend rule", () => {
  assert.equal(attendanceRate({ PRESENT: 8, LATE: 1, ABSENT: 1, EXCUSED: 5 }), 90);
  assert.equal(attendanceRate({ EXCUSED: 3 }), null);
  assert.deepEqual(sumCounts([{ PRESENT: 2 }, { PRESENT: 1, ABSENT: 1 }]), { PRESENT: 3, ABSENT: 1 });
});

test("describes sign-in devices in plain words", () => {
  const win = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const edge = `${win} Edg/131.0.0.0`;
  const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
  assert.deepEqual([win, edge, android, iphone, "curl/8.23.0", null].map(describeClient), ["Chrome on Windows", "Edge on Windows", "Chrome on Android", "Safari on iPhone or iPad", "curl", "Unknown device"]);
});
