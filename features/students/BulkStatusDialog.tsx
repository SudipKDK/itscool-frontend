"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { STUDENT_STATUSES, type StudentStatus } from "@/lib/types";
import { humanize } from "@/lib/utils";
import { AlertBanner, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, FormField, NativeSelect } from "@/components/ui";
import { studentName, type StudentRow } from "./columns";

const ENDS_ENROLMENT: StudentStatus[] = ["WITHDRAWN", "TRANSFERRED", "GRADUATED"];

/** Run `fn` over `items`, `limit` at a time. */
async function inBatches<T>(items: T[], limit: number, fn: (item: T) => Promise<unknown>) {
  const failed: T[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const results = await Promise.allSettled(items.slice(i, i + limit).map(fn));
    results.forEach((r, j) => r.status === "rejected" && failed.push(items[i + j]!));
  }
  return failed;
}

export function BulkStatusDialog({ students, open, onOpenChange, onDone }: { students: StudentRow[]; open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState<StudentStatus>("INACTIVE");
  const [running, setRunning] = useState(false);
  const changing = students.filter((s) => s.status !== status);
  // Mirrors the backend: only these statuses close the student's active enrollment.
  const leavesActive = ENDS_ENROLMENT.includes(status) && changing.some((s) => s.enrollments.length > 0);

  const apply = async () => {
    setRunning(true);
    // shortcut: one PATCH per student (each audited server-side); add a bulk endpoint if schools change hundreds at once.
    const failed = await inBatches(changing, 4, (s) => studentsApi.update(s.id, { status }));
    setRunning(false);
    await qc.invalidateQueries({ queryKey: ["students", schoolId] });
    if (failed.length) {
      toast.error(`${formatNumber(changing.length - failed.length)} updated, ${formatNumber(failed.length)} failed: ${failed.slice(0, 3).map(studentName).join(", ")}${failed.length > 3 ? "…" : ""}`);
    } else {
      toast.success(`${formatNumber(changing.length)} ${changing.length === 1 ? "student" : "students"} set to ${humanize(status).toLowerCase()}`);
      onDone();
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !running && onOpenChange(o)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Change status</DialogTitle>
          <DialogDescription>
            For {formatNumber(students.length)} selected {students.length === 1 ? "student" : "students"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <FormField label="New status">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as StudentStatus)} options={STUDENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
          </FormField>
          {leavesActive && (
            <AlertBanner tone="warning" title="This ends their current enrollment">
              {humanize(status)} students come off their section&apos;s roster and registers. Their records, marks and fees are kept.
            </AlertBanner>
          )}
          {changing.length < students.length && (
            <p className="text-xs text-muted-foreground">
              {formatNumber(students.length - changing.length)} already {humanize(status).toLowerCase()} and will be skipped.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={running}>
            Cancel
          </Button>
          <Button variant={leavesActive ? "danger" : "primary"} onClick={() => void apply()} loading={running} disabled={changing.length === 0}>
            Update {formatNumber(changing.length)} {changing.length === 1 ? "student" : "students"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
