"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { attendanceApi, commsApi, examsApi, financeApi, reportsApi } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { attendanceRate, sumCounts } from "@/lib/attendance";
import { useAuth } from "@/lib/auth";
import { todayIso } from "@/lib/dates";
import { formatLongDate, formatNumber, formatRate, plural } from "@/lib/format";
import { nprWhole } from "@/lib/money";
import { Button, ErrorState, StatCard } from "@/components/ui";
import { SetupChecklist, type SetupStep } from "./SetupChecklist";
import { AbsenteesPanel, AttendanceTodayPanel, ExamsPanel, FeesPanel, NoticesPanel, QUICK_ACTIONS, QuickActionsPanel } from "./panels";

/** Attendance below this today is worth a second look (shown in warning colour). */
const LOW_ATTENDANCE = 85;

export function AdminDashboard() {
  const { schoolId, currentSchool, can, hasModule } = useAuth();
  const fees = hasModule("fees");
  const now = useMemo(() => new Date(), []);
  const today = todayIso();
  const canReports = can("report.read");
  const canAttendance = can("attendance.report");

  const overview = useQuery({
    queryKey: ["reports-overview", schoolId],
    enabled: canReports,
    queryFn: () => reportsApi.overview(),
  });
  // A brand-new school has no current year yet: that's the setup state, not an error.
  const noYear = overview.error instanceof ApiError && overview.error.status === 404;
  const ov = overview.data;
  const yearId = ov?.academicYear.id;

  const daily = useQuery({
    queryKey: ["attendance-daily", schoolId, today],
    enabled: canAttendance && !noYear,
    queryFn: () => attendanceApi.dailyReport(today),
  });
  const absentees = useQuery({
    queryKey: ["attendance-absentees", schoolId, today],
    enabled: canAttendance && !noYear,
    queryFn: () => attendanceApi.absentees(today),
  });
  const months = useQuery({
    queryKey: ["finance-monthly", schoolId, yearId],
    enabled: canReports && fees && !!yearId,
    queryFn: () => reportsApi.financeMonthly(yearId!),
  });
  const exams = useQuery({
    queryKey: ["exams", schoolId, yearId],
    enabled: can("grade.list") && !!yearId,
    queryFn: () => examsApi.list(yearId),
  });
  const notices = useQuery({
    queryKey: ["dashboard-notices", schoolId],
    enabled: can("announcement.list"),
    queryFn: () => commsApi.listAnnouncements({ pageSize: 4 }),
  });
  const structures = useQuery({
    queryKey: ["fee-structures", schoolId, yearId],
    enabled: can("fee.create") && !!yearId,
    queryFn: () => financeApi.listStructures(yearId!),
  });

  const steps: SetupStep[] = [
    { key: "year", title: "Create this academic year", body: "Name the year and its dates, then mark it current.", href: "/setup", done: !!ov, allowed: can("academicYear.create") },
    { key: "sections", title: "Add classes and sections", body: "Grades like Class 8, split into sections like 8A and 8B.", href: "/sections", done: (ov?.people.sections ?? 0) > 0, allowed: can("classroom.create") },
    { key: "staff", title: "Add your staff", body: "Teachers can then be assigned to subjects and registers.", href: "/teachers", done: (ov?.people.teachers ?? 0) > 0, allowed: can("teacher.create") },
    {
      key: "teachers-assigned",
      title: "Give every subject a teacher",
      body: `${plural(ov?.setup?.subjectsWithoutTeacher ?? 0, "subject")} in this year's sections ${ov?.setup?.subjectsWithoutTeacher === 1 ? "has" : "have"} no teacher, so no one can set homework or enter marks for ${ov?.setup?.subjectsWithoutTeacher === 1 ? "it" : "them"}. Open a section to assign one.`,
      href: "/sections",
      done: (ov?.people.sections ?? 0) > 0 && (ov?.setup?.subjectsWithoutTeacher ?? 0) === 0,
      allowed: can("classroom.update"),
    },
    { key: "periods", title: "Set the school day's periods", body: "The bell times lessons are booked into, like 10:00–10:45.", href: "/setup", done: (ov?.setup?.periods ?? 1) > 0, allowed: can("classroom.create") },
    { key: "students", title: "Admit students", body: "Enrol students into sections, with their guardians.", href: "/students", done: (ov?.people.students ?? 0) > 0, allowed: can("student.create") },
    { key: "scale", title: "Set the grading scale", body: "The bands results and report cards use, down to 0%.", href: "/setup", done: (ov?.setup?.gradeBands ?? 1) > 0, allowed: can("grade.publish") },
    { key: "fees", title: "Set up fees", body: "Fee categories and a price list per grade, in NPR.", href: "/finance/setup", done: (structures.data?.length ?? 0) > 0, allowed: can("fee.create") },
  ];
  const checklistReady = canReports && (noYear || (!!ov && !structures.isLoading));

  const rows = daily.data ?? [];
  const taken = rows.filter((r) => r.status !== "NOT_TAKEN");
  const todayRate = taken.length ? attendanceRate(sumCounts(taken.map((r) => r.counts))) : null;
  const submitted = rows.filter((r) => r.status === "SUBMITTED").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-medium text-foreground">{formatLongDate(now)}</h1>
          <p className="mt-1 text-sm text-secondary">
            {currentSchool?.name}
            {ov && ` · Academic year ${ov.academicYear.name}`}
          </p>
        </div>
        {can("attendance.create") && !noYear && (
          <Button asChild>
            <Link href="/attendance">
              <ClipboardCheck className="h-4 w-4" aria-hidden />
              Take attendance
            </Link>
          </Button>
        )}
      </header>

      {checklistReady && <SetupChecklist steps={steps} />}

      {canReports && overview.error && !noYear && <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />}

      {!noYear && (canReports || canAttendance) && (
        <section aria-label="Key figures" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {canAttendance && (
            <StatCard
              label="Attendance today"
              loading={daily.isLoading}
              value={todayRate === null ? "Not taken" : formatRate(todayRate)}
              hint={rows.length ? `${submitted} of ${rows.length} registers submitted` : "No sections yet"}
              tone={todayRate !== null && todayRate < LOW_ATTENDANCE ? "warning" : "default"}
            />
          )}
          {canReports && (
            <>
              <StatCard
                label="Attendance, last 30 days"
                loading={overview.isLoading}
                value={formatRate(ov?.attendance.last30Days.rate)}
                hint="Late and half-day count as present"
              />
              {fees && (
                <StatCard
                  label="Collected this month"
                  loading={overview.isLoading}
                  value={ov ? nprWhole(ov.finance.collectedThisMonth) : "—"}
                  hint={ov ? `${nprWhole(ov.finance.outstanding)} outstanding` : undefined}
                />
              )}
              <StatCard
                label="Active students"
                loading={overview.isLoading}
                value={ov ? formatNumber(ov.people.students) : "—"}
                hint={ov ? `${plural(ov.people.sections, "section")} · ${plural(ov.people.teachers, "teacher")}` : undefined}
              />
            </>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {canAttendance && !noYear && (
          <>
            <AttendanceTodayPanel query={daily} canTake={can("attendance.create")} className="lg:col-span-2" />
            <AbsenteesPanel query={absentees} anySubmitted={submitted > 0} />
          </>
        )}

        {ov && fees && <FeesPanel finance={ov.finance} months={months} canSeeDues={can("fee.list")} className="lg:col-span-2" />}
        <QuickActionsPanel actions={QUICK_ACTIONS(can).filter((a) => !noYear || a.href !== "/attendance")} />

        {can("grade.list") && ov && <ExamsPanel query={exams} latest={ov.exam} canCreate={can("grade.publish")} />}
        {can("announcement.list") && <NoticesPanel query={notices} canPost={can("announcement.create")} className={can("grade.list") && ov ? "lg:col-span-2" : undefined} />}
      </div>
    </div>
  );
}
