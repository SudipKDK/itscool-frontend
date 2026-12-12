"use client";

import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Minus } from "lucide-react";
import { schoolsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { AlertBanner, ErrorState } from "@/components/ui";

/** Plain-language names for the permission catalogue's resources. */
const RESOURCE: Record<string, string> = {
  school: "School profile",
  user: "Members",
  student: "Students",
  teacher: "Staff",
  guardian: "Guardians",
  enrollment: "Enrollments",
  attendance: "Attendance",
  grade: "Exams and marks",
  fee: "Fees",
  announcement: "Notices",
  assignment: "Homework",
  classroom: "Classes and sections",
  subject: "Subjects",
  academicYear: "Academic years",
  timetable: "Timetable",
  audit: "Audit log",
  document: "Documents",
  report: "Reports and exports",
  admission: "Admissions",
};
const ACTION: Record<string, string> = { list: "see the list", read: "view", report: "school-wide reports", collect: "record payments", refund: "refund", publish: "publish", submit: "submit own work", manage: "manage anyone's", export: "export" };
const ORDER = ["SCHOOL_ADMIN", "TEACHER", "STUDENT", "GUARDIAN"];

/** What each role can do, read-only: roles are defined by the platform; custom roles need a backend first. */
export function RolesMatrix() {
  const { schoolId } = useAuth();
  const data = useQuery({ queryKey: ["school-roles", schoolId], queryFn: () => schoolsApi.roles() });
  if (data.isLoading) return <div className="h-96 animate-pulse rounded-md bg-muted" />;
  if (data.error || !data.data) return <ErrorState error={data.error ?? "Could not load roles"} onRetry={() => void data.refetch()} />;

  const roles = [...data.data.roles].sort((a, b) => (ORDER.indexOf(a.name) + 1 || 99) - (ORDER.indexOf(b.name) + 1 || 99));
  const has = new Map(roles.map((r) => [r.name, new Set(r.permissions)]));

  return (
    <div className="space-y-4">
      <AlertBanner tone="info" title="Read only">
        Roles come with every school and can&apos;t be edited yet. To change what someone can do, give them a different role in Members.
      </AlertBanner>
      <div className="max-h-[70vh] overflow-auto rounded-lg border border-border bg-surface shadow-2xs">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Permissions by role</caption>
          <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="sticky left-0 z-10 h-12 bg-muted px-4 text-left font-medium">
                Permission
              </th>
              {roles.map((r) => (
                <th key={r.name} scope="col" className="h-12 px-3 text-center font-medium">
                  <span className="block text-foreground">{humanize(r.name)}</span>
                  <span className="block font-normal tabular-nums">
                    {formatNumber(r.members)} {r.members === 1 ? "person" : "people"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.data.catalog).map(([resource, actions]) => (
              <Fragment key={resource}>
                <tr className="border-t border-border bg-canvas">
                  <th scope="rowgroup" colSpan={roles.length + 1} className="sticky left-0 px-4 py-2 text-left text-xs font-medium text-foreground">
                    {RESOURCE[resource] ?? humanize(resource)}
                  </th>
                </tr>
                {actions.map((action) => {
                  const perm = `${resource}.${action}`;
                  return (
                    <tr key={perm} className="border-t border-border hover:bg-muted/40">
                      <th scope="row" className="sticky left-0 bg-surface px-4 py-2 text-left font-normal text-secondary">
                        {ACTION[action] ? ACTION[action].charAt(0).toUpperCase() + ACTION[action].slice(1) : humanize(action)}
                        <span className="ml-2 font-mono text-2xs text-muted-foreground">{perm}</span>
                      </th>
                      {roles.map((r) => (
                        <td key={r.name} className="px-3 py-2 text-center">
                          {has.get(r.name)?.has(perm) ? <Check className="mx-auto h-4 w-4 text-success" aria-label="Allowed" /> : <Minus className="mx-auto h-4 w-4 text-border-strong" aria-label="Not allowed" />}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Families only ever see their own children, whatever the matrix says about a resource.</p>
    </div>
  );
}
