"use client";

import { humanize } from "@/lib/utils";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { attendanceApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysAgoIso, formatDate, todayIso } from "@/lib/dates";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  RegisterCell,
  TableRow,
} from "@/components/ui";

export function AttendanceHistoryPanel({ studentId }: { studentId: string }) {
  const { schoolId } = useAuth();
  const [from, setFrom] = useState(() => daysAgoIso(30));
  const [to, setTo] = useState(() => todayIso());

  const backwards = !!from && !!to && from > to;
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student-attendance", schoolId, studentId, from, to],
    queryFn: () => attendanceApi.studentReport(studentId, from, to),
    enabled: !!from && !!to && !backwards,
  });

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
        <div>
          <CardTitle>Attendance history</CardTitle>
          {/* The pickers are AD; this line follows the reader's calendar (AD or BS). */}
          <p className="text-xs text-muted-foreground mt-0.5">
            {from && to && !backwards ? `${formatDate(from)} to ${formatDate(to)}` : "Choose a date range"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-8 w-auto text-xs" />
          <span className="text-xs text-muted-foreground" aria-hidden>
            to
          </span>
          <Input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-8 w-auto text-xs" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {backwards ? (
          <p role="alert" className="text-sm text-danger">
            The start date is after the end date. Pick an earlier start date.
          </p>
        ) : isLoading ? (
          <div className="h-32 rounded-md bg-muted animate-pulse" />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : !data ? null : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="rounded-lg border border-border bg-canvas p-3">
                <div className="text-2xs text-muted-foreground">Rate</div>
                <div className="mt-1 text-lg font-medium tabular-nums text-primary">
                  {data.rate !== null ? `${data.rate}%` : "—"}
                </div>
              </div>
              {(["PRESENT", "ABSENT", "LATE", "EXCUSED", "HALF_DAY"] as const).map((status) => (
                <div key={status} className="rounded-lg border border-border bg-canvas p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <RegisterCell status={status} />
                    {humanize(status)}
                  </div>
                  <div className="mt-1.5 text-lg font-medium tabular-nums">{data.counts[status] ?? 0}</div>
                </div>
              ))}
            </div>

            {data.records.length === 0 ? (
              <EmptyState title="No attendance records" description="No submitted registers were found in this date range." />
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remark</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.records.map((r, i) => (
                      <TableRow key={`${r.date}-${i}`}>
                        <TableCell className="tabular-nums font-medium">{formatDate(r.date)}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-2">
                            <RegisterCell status={r.status} />
                            {humanize(r.status)}
                          </span>
                        </TableCell>
                        <TableCell className="text-secondary">{r.remark ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
