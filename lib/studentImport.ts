/**
 * CSV rows -> the same admission payload as the single "Admit student" form (POST /students/import).
 * Checks here mirror the backend's validators so problems show per spreadsheet row before anything is sent;
 * the server re-validates everything and still has the last word (duplicates in the database, full sections).
 */

export const IMPORT_COLUMNS = [
  "first_name",
  "last_name",
  "admission_no",
  "gender",
  "date_of_birth",
  "email",
  "class",
  "section",
  "roll_no",
  "guardian_first_name",
  "guardian_last_name",
  "guardian_relationship",
  "guardian_phone",
  "guardian_email",
] as const;
type Column = (typeof IMPORT_COLUMNS)[number];

export const IMPORT_EXAMPLE: Record<Column, string> = {
  first_name: "Asha",
  last_name: "Shrestha",
  admission_no: "ADM-2083-001",
  gender: "F",
  date_of_birth: "2014-05-21",
  email: "",
  class: "Grade 8",
  section: "A",
  roll_no: "1",
  guardian_first_name: "Sita",
  guardian_last_name: "Shrestha",
  guardian_relationship: "Mother",
  guardian_phone: "+977 9800000000",
  guardian_email: "sita@example.com",
};

export type ImportSection = { id: string; name: string; grade: { name: string } };
/** `row` is the spreadsheet row number (the header is row 1). */
export type ImportRow = { row: number; name: string; payload: Record<string, unknown>; errors: string[] };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s()-]{6,20}$/; // same as backend guardianBody
const GENDER: Record<string, string> = { m: "MALE", male: "MALE", f: "FEMALE", female: "FEMALE", o: "OTHER", other: "OTHER" };
const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

function isRealDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function buildImportRows(records: string[][], sections: ImportSection[]): { rows: ImportRow[]; missingColumns: string[] } {
  const [header = [], ...body] = records;
  const index = new Map(header.map((h, i) => [h.trim().toLowerCase().replace(/[\s-]+/g, "_"), i]));
  const missingColumns = (["first_name", "last_name"] as const).filter((c) => !index.has(c));
  if (missingColumns.length) return { rows: [], missingColumns };

  const bySection = new Map(sections.map((s) => [`${key(s.grade.name)}|${key(s.name)}`, s.id]));
  const byGrade = new Map<string, string[]>();
  for (const s of sections) byGrade.set(key(s.grade.name), [...(byGrade.get(key(s.grade.name)) ?? []), s.id]);
  const seenAdmission = new Map<string, number>();

  const rows: ImportRow[] = [];
  body.forEach((cells, i) => {
    if (cells.every((c) => !c.trim())) return; // blank lines at the end of a spreadsheet
    const get = (c: Column) => (index.has(c) ? (cells[index.get(c)!] ?? "").trim() : "");
    const row = i + 2;
    const errors: string[] = [];
    const firstName = get("first_name");
    const lastName = get("last_name");
    if (!firstName) errors.push("First name is missing");
    if (!lastName) errors.push("Last name is missing");
    if (firstName.length > 100 || lastName.length > 100) errors.push("Names can be at most 100 characters");

    const payload: Record<string, unknown> = { firstName, lastName };
    const admissionNumber = get("admission_no");
    if (admissionNumber) {
      const earlier = seenAdmission.get(admissionNumber.toLowerCase());
      if (earlier) errors.push(`Admission number ${admissionNumber} is also on row ${earlier}`);
      else seenAdmission.set(admissionNumber.toLowerCase(), row);
      payload.admissionNumber = admissionNumber;
    }
    const gender = get("gender");
    if (gender) {
      if (GENDER[gender.toLowerCase()]) payload.gender = GENDER[gender.toLowerCase()];
      else errors.push(`Gender "${gender}" should be M, F or O`);
    }
    const dob = get("date_of_birth");
    if (dob) {
      if (isRealDate(dob)) payload.dateOfBirth = dob;
      else errors.push(`Date of birth "${dob}" should be YYYY-MM-DD, e.g. 2014-05-21`);
    }
    const email = get("email");
    if (email) {
      if (EMAIL.test(email)) payload.email = email.toLowerCase();
      else errors.push(`Email "${email}" is not valid`);
    }

    const grade = get("class");
    const section = get("section");
    if (grade) {
      const inGrade = byGrade.get(key(grade)) ?? [];
      const sectionId = section ? bySection.get(`${key(grade)}|${key(section)}`) : inGrade.length === 1 ? inGrade[0] : undefined;
      if (sectionId) payload.enrollment = { sectionId, rollNumber: get("roll_no") || null };
      else if (!inGrade.length) errors.push(`No class "${grade}" this year`);
      else if (!section) errors.push(`${grade} has ${inGrade.length} sections: say which one`);
      else errors.push(`No section "${section}" in ${grade} this year`);
    } else if (section) errors.push("Section given without a class");

    const g = { firstName: get("guardian_first_name"), lastName: get("guardian_last_name"), phone: get("guardian_phone"), email: get("guardian_email") };
    if (g.firstName || g.lastName || g.phone || g.email) {
      if (!g.firstName || !g.lastName) errors.push("Guardian needs a first and last name");
      if (g.phone && !PHONE.test(g.phone)) errors.push(`Guardian phone "${g.phone}" is not valid`);
      if (g.email && !EMAIL.test(g.email)) errors.push(`Guardian email "${g.email}" is not valid`);
      payload.guardians = [
        {
          relationship: get("guardian_relationship") || "Guardian",
          isPrimary: true,
          guardian: { firstName: g.firstName, lastName: g.lastName, phone: g.phone || null, email: g.email.toLowerCase() || null },
        },
      ];
    }

    rows.push({ row, name: `${firstName} ${lastName}`.trim() || "(no name)", payload, errors });
  });
  return { rows, missingColumns };
}
