import { test } from "node:test";
import assert from "node:assert/strict";
import { bandFor, parseMark, percentOf } from "./grading.ts";

const bands = [
  { label: "C", minPercent: 40, remark: null },
  { label: "A", minPercent: 80, remark: null },
  { label: "B", minPercent: 60, remark: null },
];

test("percent and band match the backend rules", () => {
  assert.equal(percentOf(2, 3), 66.67);
  assert.equal(bandFor(80, bands)?.label, "A");
  assert.equal(bandFor(79.99, bands)?.label, "B");
  assert.equal(bandFor(10, bands), null);
  assert.equal(bandFor(null, bands), null);
});

test("mark cells accept numbers, AB and blanks, and reject the rest", () => {
  assert.deepEqual(parseMark("45.5", 100), { value: 45.5 });
  assert.deepEqual(parseMark(" AB ", 100), { value: null });
  assert.deepEqual(parseMark("", 100), { value: undefined });
  assert.equal(parseMark("101", 100).error, "Out of 100");
  assert.ok(parseMark("4.555", 100).error);
  assert.ok(parseMark("-1", 100).error);
});
