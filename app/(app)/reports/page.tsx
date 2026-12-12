"use client";

import { formatNumber, plural } from "@/lib/format";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Phone } from "lucide-react";
import { academicApi, examsApi, reportsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysAgoIso, todayIso } from "@/lib/dates";
import { npr, nprWhole } from "@/lib/money";
import {
  Badge,
  BarSeriesChart,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DualBarChart,
  EmptyState,
  ErrorState,
  FormField,
  HorizontalBarList,
  Input,
  NativeSelect,
  PageHeader,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function ReportsPage() {
  return (
    <RequirePermission permission="report.read">
      <ReportsContent />
    </RequirePermission>
  );
}

function ReportsContent() {
  const { schoolId, can, hasModule } = useAuth();
  const [from, setFrom] = useState(() => daysAgoIso(60));
  const [to, setTo] = useState(() => todayIso());
  const [threshold, setThreshold] = useState("75");
  const [minDays, setMinDays] = useState("5");
  const [sectionId, setSectionId] = useState("");
  const [yearId, setYearId] = useState("");
  const [examId, setExamId] = useState("");

  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const sections = useQuery({ queryKey: ["sections", schoolId], queryFn: () => academicApi.listSections() });
  const exams = useQuery({ queryKey: ["exams", schoolId], enabled: hasModule("exams"), queryFn: () => examsApi.list() });

  const activeYearId = yearId || years.data?.find((y) => y.isCurrent)?.id || years.data?.[0]?.id || "";
  const activeExamId = examId || exams.data?.[0]?.id || "";

  const overview = useQuery({
    queryKey: ["reports-overview", schoolId, activeYearId],
    queryFn: () => reportsApi.overview(activeYearId || undefined),
  });
  const trend = useQuery({
    queryKey: ["reports-trend", schoolId, from, to, sectionId],
    queryFn: () => reportsApi.attendanceTrend(from, to, sectionId || undefined),
  });
  const sectionRates = useQuery({
    queryKey: ["reports-sections", schoolId, from, to],
    queryFn: () => reportsApi.sectionAttendance(from, to),
  });
  const atRisk = useQuery({
    queryKey: ["reports-at-risk", schoolId, from, to, threshold, minDays, sectionId],
    queryFn: () =>
      reportsApi.atRiskStudents({
        from,
        to,
        threshold: Number(threshold) || 75,
        minDays: Number(minDays) || 5,
        sectionId: sectionId || undefined,
      }),
  });
  const examAnalysis = useQuery({
    queryKey: ["reports-exam", schoolId, activeExamId],
    enabled: !!activeExamId,
    queryFn: () => reportsApi.examAnalysis(activeExamId),
  });
  const financeMonthly = useQuery({
    queryKey: ["reports-finance", schoolId, activeYearId],
    enabled: !!activeYearId && hasModule("fees"),
    queryFn: () => reportsApi.financeMonthly(activeYearId),
  });

  const canExport = can("report.export");
  const runExport = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };

  const ov = overview.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & exports"
        subtitle="School-wide attendance trends, early-warning at-risk students, exam analysis, finance, and CSV exports."
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Academic year" className="min-w-[170px]">
            <NativeSelect
              value={activeYearId}
              onChange={(e) => setYearId(e.target.value)}
              options={(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))}
            />
          </FormField>
          <FormField label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </FormField>
          <FormField label="Section (optional)" className="min-w-[190px]">
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              placeholder="All sections"
              options={(sections.data ?? []).map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))}
            />
          </FormField>
        </CardContent>
      </Card>

      {ov && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Active students" value={formatNumber(ov.people.students)} hint={`${plural(ov.people.teachers, "teacher")} · ${plural(ov.people.sections, "section")}`} />
          <StatCard
            label="30-day attendance"
            value={ov.attendance.last30Days.rate !== null ? `${ov.attendance.last30Days.rate}%` : "—"}
            hint={`${ov.attendance.registersSubmittedToday}/${ov.attendance.registersExpectedToday} registers today`}
            tone="primary"
          />
          <StatCard
            label="Homework hand-in (30d)"
            value={ov.homework.handInRate !== null ? `${ov.homework.handInRate}%` : "—"}
            hint={`${ov.homework.handedIn}/${ov.homework.expected} submissions`}
          />
          <StatCard
            label="Fee collection"
            value={nprWhole(ov.finance.collected)}
            hint={`${nprWhole(ov.finance.outstanding)} outstanding`}
            tone="success"
          />
        </div>
      )}

      {/* Attendance Trend + Per Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Weekly attendance rate (%)</CardTitle>
          </CardHeader>
          <CardContent>
            {trend.isLoading ? (
              <div className="h-44 rounded-md bg-muted animate-pulse" />
            ) : trend.error ? (
              <ErrorState error={trend.error} onRetry={() => void trend.refetch()} />
            ) : (
              <BarSeriesChart
                data={(trend.data ?? []).map((w) => ({
                  label: w.weekStart.slice(5),
                  value: w.rate ?? 0,
                }))}
                valueFormatter={(v) => `${v}%`}
                emptyText="No submitted attendance in this range."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Attendance rate by section</CardTitle>
          </CardHeader>
          <CardContent>
            {sectionRates.isLoading ? (
              <div className="h-44 rounded-md bg-muted animate-pulse" />
            ) : sectionRates.error ? (
              <ErrorState error={sectionRates.error} onRetry={() => void sectionRates.refetch()} />
            ) : (
              <HorizontalBarList
                items={(sectionRates.data ?? []).map((s) => ({
                  label: s.section.name,
                  value: s.rate ?? 0,
                  tone: (s.rate ?? 100) < 75 ? "danger" : (s.rate ?? 100) < 85 ? "warning" : "primary",
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* At-risk Students */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Students at risk (early warning)</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Students below attendance threshold with minimum recorded days</p>
          </div>
          <div className="flex items-center gap-2">
            <FormField label="Below %" className="w-24">
              <Input type="number" min={1} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} className="h-8 text-xs" />
            </FormField>
            <FormField label="Min days" className="w-24">
              <Input type="number" min={1} max={365} value={minDays} onChange={(e) => setMinDays(e.target.value)} className="h-8 text-xs" />
            </FormField>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {atRisk.isLoading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : atRisk.error ? (
            <div className="p-5"><ErrorState error={atRisk.error} onRetry={() => void atRisk.refetch()} /></div>
          ) : !atRisk.data?.length ? (
            <div className="p-5"><EmptyState title="No at-risk students" description={`No students below ${threshold}% attendance in this window.`} /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">Absent / days</TableHead>
                  <TableHead>Guardian contact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {atRisk.data.map((r) => (
                  <TableRow key={r.student.id}>
                    <TableCell className="font-medium">
                      <Link href={`/students/${r.student.id}`} className="hover:text-primary hover:underline">
                        {r.student.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-secondary">{r.student.className ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="danger">{r.rate}%</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-secondary">
                      {r.absent} / {r.days}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.contact ? (
                        <div>
                          <span>
                            {r.contact.name} ({r.contact.relationship})
                          </span>
                          {r.contact.phone && (
                            <a href={`tel:${r.contact.phone}`} className="ml-2 inline-flex items-center gap-1 text-primary hover:underline">
                              <Phone className="h-3 w-3" />
                              {r.contact.phone}
                            </a>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Exam Analysis + Monthly Finance */}
      <div className="grid gap-6 lg:grid-cols-2">
        {hasModule("exams") && (
        <Card>
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
            <CardTitle>Exam analysis</CardTitle>
            <NativeSelect
              value={activeExamId}
              onChange={(e) => setExamId(e.target.value)}
              placeholder="Select exam"
              options={(exams.data ?? []).map((e) => ({ value: e.id, label: e.name }))}
              className="min-w-[180px]"
            />
          </CardHeader>
          <CardContent className="space-y-4">
            {!activeExamId ? (
              <EmptyState title="No exams" />
            ) : examAnalysis.isLoading ? (
              <div className="h-44 rounded-md bg-muted animate-pulse" />
            ) : examAnalysis.error ? (
              <ErrorState error={examAnalysis.error} onRetry={() => void examAnalysis.refetch()} />
            ) : examAnalysis.data ? (
              <>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-border bg-canvas p-3">
                    <div className="text-2xs text-muted-foreground">Students</div>
                    <div className="mt-1 text-lg font-medium tabular-nums">{examAnalysis.data.students}</div>
                  </div>
                  <div className="rounded-lg border border-border bg-canvas p-3">
                    <div className="text-2xs text-muted-foreground">Average</div>
                    <div className="mt-1 text-lg font-medium tabular-nums text-primary">
                      {examAnalysis.data.average !== null ? `${examAnalysis.data.average}%` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-canvas p-3">
                    <div className="text-2xs text-muted-foreground">Pass rate</div>
                    <div className="mt-1 text-lg font-medium tabular-nums text-success">
                      {examAnalysis.data.passRate !== null ? `${examAnalysis.data.passRate}%` : "—"}
                    </div>
                  </div>
                </div>

                <HorizontalBarList
                  items={examAnalysis.data.subjects.map((s) => ({
                    label: s.subject,
                    value: s.average ?? 0,
                    hint: s.passRate !== null ? `${s.passRate}% pass` : undefined,
                  }))}
                  emptyText="No subject marks yet."
                />
              </>
            ) : null}
          </CardContent>
        </Card>
        )}

        {hasModule("fees") && (
        <Card>
          <CardHeader>
            <CardTitle>Monthly fees (billed vs collected)</CardTitle>
          </CardHeader>
          <CardContent>
            {financeMonthly.isLoading ? (
              <div className="h-44 rounded-md bg-muted animate-pulse" />
            ) : financeMonthly.error ? (
              <ErrorState error={financeMonthly.error} onRetry={() => void financeMonthly.refetch()} />
            ) : (
              <DualBarChart
                data={(financeMonthly.data ?? []).map((m) => ({
                  label: m.month,
                  primary: m.billed,
                  secondary: m.net,
                }))}
                primaryLabel="Billed"
                secondaryLabel="Net collected"
                valueFormatter={(v) => npr(v)}
                emptyText="No invoices or payments in this academic year."
              />
            )}
          </CardContent>
        </Card>
        )}
      </div>

      {/* CSV Exports */}
      {canExport && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>CSV data exports</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Streamed UTF-8 CSV exports using the filters above. Every export is recorded in the audit log.
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button size="sm" variant="outline" onClick={() => void runExport(() => reportsApi.exportStudents(activeYearId || undefined))}>
              <Download className="h-3.5 w-3.5" />
              Students CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runExport(() => reportsApi.exportAttendance(from, to, sectionId || undefined))}>
              <Download className="h-3.5 w-3.5" />
              Attendance CSV
            </Button>
            {activeExamId && (
              <Button size="sm" variant="outline" onClick={() => void runExport(() => reportsApi.exportExamResults(activeExamId))}>
                <Download className="h-3.5 w-3.5" />
                Exam Results CSV
              </Button>
            )}
            {activeYearId && hasModule("fees") && (
              <Button size="sm" variant="outline" onClick={() => void runExport(() => reportsApi.exportInvoices(activeYearId))}>
                <Download className="h-3.5 w-3.5" />
                Invoices CSV
              </Button>
            )}
            {hasModule("fees") && (
              <Button size="sm" variant="outline" onClick={() => void runExport(() => reportsApi.exportPayments(from, to))}>
                <Download className="h-3.5 w-3.5" />
                Payments CSV
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
