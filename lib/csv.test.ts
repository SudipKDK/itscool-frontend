import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, parseCsv, toCsv } from "./csv.ts";

test("parseCsv reads Excel and our own exports back", () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  assert.deepEqual(parseCsv('a\n"line 1\nline 2"\nlast'), [["a"], ["line 1\nline 2"], ["last"]]);
  assert.deepEqual(parseCsv("a,,c\n,\n"), [["a", "", "c"], ["", ""]]);
  const exported = toCsv([{ p: "+977 9800000000", n: "आशा" }], [{ header: "phone", value: (r) => r.p }, { header: "name", value: (r) => r.n }]);
  assert.deepEqual(parseCsv(exported), [["phone", "name"], ["+977 9800000000", "आशा"]], "formula guard undone");
});

test("csv cells are quoted, escaped and formula-safe", () => {
  assert.equal(csvCell('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvCell("=SUM(A1)"), `"'=SUM(A1)"`);
  assert.equal(csvCell(null), '""');
  const csv = toCsv([{ n: "आशा", a: 1 }], [{ header: "Name", value: (r) => r.n }, { header: "Age", value: (r) => r.a }]);
  assert.equal(csv, '﻿"Name","Age"\r\n"आशा","1"');
});
