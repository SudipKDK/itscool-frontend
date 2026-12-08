import { test } from "node:test";
import assert from "node:assert/strict";
import { fillTemplate, smsParts } from "./sms.ts";

test("SMS parts follow GSM-7 and Unicode limits", () => {
  assert.deepEqual(smsParts("a".repeat(160)), { encoding: "GSM-7", length: 160, parts: 1, perPart: 160 });
  assert.equal(smsParts("a".repeat(161)).parts, 2);
  assert.equal(smsParts("€".repeat(80)).length, 160, "extended characters count double");
  const nepali = "विद्यालय".repeat(10);
  assert.equal(smsParts(nepali).encoding, "Unicode");
  assert.equal(smsParts("नमस्ते").parts, 1);
  assert.equal(smsParts("न".repeat(71)).parts, 2);
});

test("templates fill known placeholders and leave unknown ones visible", () => {
  assert.equal(fillTemplate("Hi {student_name}, {oops}", { student_name: "Asha" }), "Hi Asha, {oops}");
});
