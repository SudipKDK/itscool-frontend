import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "./client.ts";

test("validation errors read as sentences, labelled only when the message doesn't name the field", () => {
  const e = new ApiError(400, "VALIDATION_ERROR", "body.endDate: Start date must be before end date., body.firstName: Required");
  assert.equal(e.message, "Start date must be before end date. First name: Required.");
  assert.deepEqual(e.fields, { endDate: "Start date must be before end date.", firstName: "Required" });
});
