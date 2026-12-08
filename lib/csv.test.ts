import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, toCsv } from "./csv.ts";

test("csv cells are quoted, escaped and formula-safe", () => {
  assert.equal(csvCell('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvCell("=SUM(A1)"), `"'=SUM(A1)"`);
  assert.equal(csvCell(null), '""');
  const csv = toCsv([{ n: "आशा", a: 1 }], [{ header: "Name", value: (r) => r.n }, { header: "Age", value: (r) => r.a }]);
  assert.equal(csv, '﻿"Name","Age"\r\n"आशा","1"');
});
