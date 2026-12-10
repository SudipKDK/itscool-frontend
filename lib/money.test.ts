import { test } from "node:test";
import assert from "node:assert/strict";
import { npr, nprWhole, toPaisa } from "./money.ts";

test("npr shows paisa only when there are some, and never rounds", () => {
  assert.equal(npr(1900000), "Rs 19,000");
  assert.equal(npr(19650000), "Rs 1,96,500");
  assert.equal(npr(150050), "Rs 1,500.50");
  assert.equal(npr(-150005), "-Rs 1,500.05");
  assert.equal(npr(0), "Rs 0");
  assert.equal(nprWhole(150050), "Rs 1,501");
  assert.equal(toPaisa("1,500.50"), 150050);
});
