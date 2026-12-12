"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download } from "lucide-react";
import { attendanceApi } from "@/lib/api";
import { attendanceRate, sumCounts } from "@/lib/attendance";
import { useAuth } from "@/lib/auth";
import { downloadCsv, toCsv } from "@/lib/csv";
import { daysAgoIso, todayIso } from "@/lib/dates";
import { formatNumber, formatRate } from "@/lib/format";
import type { Section, SectionAttendanceReport } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, ErrorState, Input, NativeSelect, StatCard } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";
import { CalendarHeatmap } from "./CalendarHeatmap";

/** Below this, a student is flagged for follow-up, once there are enough marked days to judge (same as Analytics). */
const AT_RISK = 75;
const MIN_DAYS = 5;
const daysMarked = (c: Record<string, number | undefined>) => Object.values(c).reduce<number>((n, v) => n + (v ?? 0), 0);
const isAtRisk = (s: { rate: number | null; counts: Record<string, number | undefined> }) =>
  s.rate !== null && s.rate < AT_RISK && daysMarked(s.counts) >= MIN_DAYS;
const RANGES = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "180", label: "Last 6 months" },
  { value: "custom", label: "Custom range" },
];

type Student = SectionAttendanceReport["students"][number];

export function SectionReport({
  sections,
  sectionId,
  range,
  from: customFrom,
  to: customTo,
  onChange,
}: {
  sections: Section[];
  sectionId: string;
  range: string;
  from: string;
  to: string;
  onChange: (p: { section?: string; range?: string; from?: string; to?: string }) => void;
}) {
  const { schoolId } = useAuth();
  const custom = range === "custom";
  const to = custom && customTo ? customTo : todayIso();
  const from = custom && customFrom ? customFrom : daysAgoIso(Number(range) || 30);

  const report = useQuery({
    queryKey: ["attendance-section-report", schoolId, sectionId, from, to],
    enabled: !!sectionId && from <= to,
    queryFn: () => attendanceApi.sectionReport(sectionId, from, to),
  });
  const data = report.data;
  const overall = data ? attendanceRate(sumCounts(data.students.map((s) => s.counts))) : null;
  const atRisk = data?.students.filter(isAtRisk) ?? [];
  const section = sections.find((s) => s.id === sectionId);

  const exportCsv = (rows: Student[]) =>
    downloadCsv(
      `attendance-${section ? `${section.grade.name}-${section.name}`.replace(/\s+/g, "") : "section"}-${from}-to-${to}.csv`,
      toCsv(rows, [
        { header: "Student", value: (s) => s.name },
        { header: "Present", value: (s) => s.counts.PRESENT ?? 0 },
        { header: "Absent", value: (s) => s.counts.ABSENT ?? 0 },
        { header: "Late", value: (s) => s.counts.LATE ?? 0 },
        { header: "Half day", value: (s) => s.counts.HALF_DAY ?? 0 },
        { header: "Excused", value: (s) => s.counts.EXCUSED ?? 0 },
        { header: "Rate %", value: (s) => s.rate ?? "" },
      ])
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="space-y-1 sm:w-56">
          <span className="block text-xs font-medium text-foreground">Class</span>
          <NativeSelect value={sectionId} onChange={(e) => onChange({ section: e.target.value })} options={sections.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))} />
        </label>
        <label className="space-y-1 sm:w-44">
          <span className="block text-xs font-medium text-foreground">Period</span>
          <NativeSelect value={range} onChange={(e) => onChange({ range: e.target.value })} options={RANGES} />
        </label>
        {custom && (
          <div className="flex items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-foreground">From</span>
              <Input type="date" value={from} max={to} onChange={(e) => onChange({ from: e.target.value })} />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-medium text-foreground">To</span>
              <Input type="date" value={to} min={from} max={todayIso()} onChange={(e) => onChange({ to: e.target.value })} />
            </label>
          </div>
        )}
      </div>

      {report.error ? (
        <ErrorState error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <StatCard label="Attendance rate" loading={report.isLoading} value={formatRate(overall)} hint="Late and half-day count as present" tone={overall !== null && overall < 85 ? "warning" : "default"} />
            <StatCard label="Registers submitted" loading={report.isLoading} value={formatNumber(data?.days ?? 0)} hint="School days with a submitted register" />
            <StatCard
              label={`Below ${AT_RISK}%`}
              loading={report.isLoading}
              value={formatNumber(atRisk.length)}
              hint={atRisk.length ? "Students to follow up with" : `No one at risk (needs ${MIN_DAYS}+ marked days)`}
              tone={atRisk.length ? "danger" : "default"}
              className="col-span-2 lg:col-span-1"
            />
          </section>

          <Panel title="Day by day" description="Each square is a school day; hover or focus it for the figures">
            <div className="p-5">
              {report.isLoading ? <div className="h-40 animate-pulse rounded-md bg-muted" /> : data && <CalendarHeatmap from={from} to={to} days={data.byDay} />}
            </div>
          </Panel>

          <Panel
            title="Students"
            description="Lowest attendance first"
            action={
              data && data.students.length > 0 ? (
                <Button variant="outline" size="sm" onClick={() => exportCsv(data.students)}>
                  <Download className="h-4 w-4" aria-hidden />
                  Export CSV
                </Button>
              ) : undefined
            }
          >
            {report.isLoading ? (
              <div className="space-y-2 p-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-8 animate-pulse rounded-md bg-muted" />
                ))}
              </div>
            ) : !data?.students.length ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <BarChart3 className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
                <p className="text-sm font-medium text-foreground">No submitted registers in this period</p>
                <p className="mt-1 text-sm text-secondary">Pick a longer period, or submit today&apos;s register first.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Attendance by student</caption>
                  <thead className="bg-muted text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="h-10 px-5 font-medium">Student</th>
                      {["Present", "Absent", "Late", "Excused"].map((h) => (
                        <th key={h} scope="col" className="hidden h-10 px-3 text-right font-medium sm:table-cell">
                          {h}
                        </th>
                      ))}
                      <th scope="col" className="h-10 w-40 px-5 text-right font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.students.map((s) => {
                      const risk = isAtRisk(s);
                      return (
                        <tr key={s.id} className="hover:bg-muted/50">
                          <td className="px-5 py-2.5">
                            <Link href={`/students/${s.id}?tab=attendance`} className="font-medium text-foreground hover:text-primary">
                              {s.name}
                            </Link>
                          </td>
                          <td className="hidden px-3 text-right tabular-nums text-secondary sm:table-cell">{s.counts.PRESENT ?? 0}</td>
                          <td className={cn("hidden px-3 text-right tabular-nums sm:table-cell", s.counts.ABSENT ? "text-danger" : "text-secondary")}>{s.counts.ABSENT ?? 0}</td>
                          <td className="hidden px-3 text-right tabular-nums text-secondary sm:table-cell">{(s.counts.LATE ?? 0) + (s.counts.HALF_DAY ?? 0)}</td>
                          <td className="hidden px-3 text-right tabular-nums text-secondary sm:table-cell">{s.counts.EXCUSED ?? 0}</td>
                          <td className="px-5">
                            <div className="flex items-center justify-end gap-2">
                              <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
                                <div className={cn("h-full rounded-full", risk ? "bg-danger" : "bg-success")} style={{ width: `${s.rate ?? 0}%` }} />
                              </div>
                              <span className={cn("w-14 text-right font-medium tabular-nums", risk ? "text-danger" : "text-foreground")}>{formatRate(s.rate)}</span>
                              {risk && <span className="sr-only">(below {AT_RISK}%)</span>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
