"use client";

import Link from "next/link";
import { columnHelper, selectColumn } from "@/components/data-table/DataTable";
import { Badge, statusBadgeVariant } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import type { Student } from "@/lib/types";
import { cn, getInitials, humanize } from "@/lib/utils";

export type StudentRow = Student & { createdAt?: string };

export const studentName = (s: Pick<Student, "firstName" | "lastName">) => `${s.firstName} ${s.lastName}`;
export const studentClass = (s: Student) => {
  const e = s.enrollments[0];
  return e ? `${e.section.grade.name} – ${e.section.name}` : null;
};

/** Column id -> the API's sort key. Only these columns sort. */
export const SORTABLE = { name: "name", admissionNumber: "admissionNumber", createdAt: "createdAt" } as const;

const h = columnHelper<StudentRow>();

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-medium text-primary",
        size === "lg" ? "h-14 w-14 text-base" : "h-8 w-8 text-2xs"
      )}
      aria-hidden
    >
      {getInitials(name)}
    </span>
  );
}

export const studentColumns = h.columns([
  selectColumn<StudentRow>(studentName),
  h.accessor((s) => studentName(s), {
    id: "name",
    header: "Student",
    enableHiding: false,
    cell: ({ row }) => {
      const s = row.original;
      return (
        <div className="flex items-center gap-3">
          <Avatar name={studentName(s)} />
          <div className="min-w-0">
            <Link href={`/students/${s.id}`} className="block truncate font-medium text-foreground hover:text-primary">
              {studentName(s)}
            </Link>
            {s.email && <span className="block truncate text-xs text-muted-foreground">{s.email}</span>}
          </div>
        </div>
      );
    },
  }),
  h.accessor("admissionNumber", {
    header: "Admission no.",
    cell: (c) => <span className="font-mono text-xs text-secondary">{c.getValue() ?? "—"}</span>,
  }),
  h.accessor((s) => studentClass(s), {
    id: "class",
    header: "Class",
    enableSorting: false,
    cell: (c) => (c.getValue() ? <span className="text-secondary">{c.getValue()}</span> : <span className="text-muted-foreground">Not enrolled</span>),
  }),
  h.accessor((s) => s.enrollments[0]?.rollNumber ?? null, {
    id: "roll",
    header: "Roll no.",
    enableSorting: false,
    cell: (c) => <span className="tabular-nums text-secondary">{c.getValue() ?? "—"}</span>,
  }),
  h.accessor("gender", {
    header: "Gender",
    enableSorting: false,
    cell: (c) => <span className="text-secondary">{c.getValue() ? humanize(c.getValue()!) : "—"}</span>,
  }),
  h.accessor("dateOfBirth", {
    header: "Date of birth",
    enableSorting: false,
    cell: (c) => <span className="tabular-nums text-secondary">{c.getValue() ? formatDate(c.getValue(), "d MMM yyyy") : "—"}</span>,
  }),
  h.accessor("createdAt", {
    header: "Added",
    cell: (c) => <span className="tabular-nums text-secondary">{formatDate(c.getValue(), "d MMM yyyy")}</span>,
  }),
  h.accessor("status", {
    header: "Status",
    enableSorting: false,
    cell: (c) => <Badge variant={statusBadgeVariant(c.getValue())}>{humanize(c.getValue())}</Badge>,
  }),
]);

/** Hidden until someone turns them on in "Columns". */
export const DEFAULT_HIDDEN = { gender: false, dateOfBirth: false, createdAt: false };
