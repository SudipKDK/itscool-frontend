import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImportRows } from "./studentImport.ts";

const sections = [
  { id: "s8a", name: "A", grade: { name: "Grade 8" } },
  { id: "s8b", name: "B", grade: { name: "Grade 8" } },
  { id: "s7a", name: "A", grade: { name: "Grade 7" } },
];
const header = ["First Name", "last_name", "admission_no", "gender", "date_of_birth", "class", "section", "roll_no", "guardian_first_name", "guardian_last_name", "guardian_phone"];

test("builds the same payload as a single admission, matching class and section by name", () => {
  const { rows } = buildImportRows([header, ["Asha", "Rai", "A-1", "f", "2014-05-21", "grade 8", "b", "3", "Sita", "Rai", "+977 9800000000"], ["", "", "", "", "", "", "", "", "", "", ""]], sections);
  assert.equal(rows.length, 1, "blank rows are skipped");
  assert.deepEqual(rows[0], {
    row: 2,
    name: "Asha Rai",
    errors: [],
    payload: {
      firstName: "Asha",
      lastName: "Rai",
      admissionNumber: "A-1",
      gender: "FEMALE",
      dateOfBirth: "2014-05-21",
      enrollment: { sectionId: "s8b", rollNumber: "3" },
      guardians: [{ relationship: "Guardian", isPrimary: true, guardian: { firstName: "Sita", lastName: "Rai", phone: "+977 9800000000", email: null } }],
    },
  });
  const onlyGrade7 = buildImportRows([["first_name", "last_name", "class"], ["Bina", "Rai", "Grade 7"]], sections).rows[0]!;
  assert.deepEqual(onlyGrade7.payload.enrollment, { sectionId: "s7a", rollNumber: null }, "a class with one section needs no section column");
});

test("reports every problem on its spreadsheet row", () => {
  const { rows } = buildImportRows(
    [
      header,
      ["", "Rai", "A-1", "x", "21/05/2014", "Grade 8", "", "", "Sita", "", "12"],
      ["Cara", "Rai", "a-1", "", "2014-02-30", "Grade 9", "A", "", "", "", ""],
    ],
    sections
  );
  assert.deepEqual(rows[0]!.errors, [
    "First name is missing",
    'Gender "x" should be M, F or O',
    'Date of birth "21/05/2014" should be YYYY-MM-DD, e.g. 2014-05-21',
    "Grade 8 has 2 sections: say which one",
    "Guardian needs a first and last name",
    'Guardian phone "12" is not valid',
  ]);
  assert.deepEqual(rows[1]!.errors, ["Admission number a-1 is also on row 2", 'Date of birth "2014-02-30" should be YYYY-MM-DD, e.g. 2014-05-21', 'No class "Grade 9" this year']);
  assert.deepEqual(buildImportRows([["name", "surname"]], sections).missingColumns, ["first_name", "last_name"]);
});
