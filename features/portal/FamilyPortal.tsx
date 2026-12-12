"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Award, BookOpenCheck, CalendarCheck2, CalendarClock, ChevronRight, FileText, Megaphone, Receipt, UserX } from "lucide-react";
import { attendanceApi, commsApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysAgoIso, formatDate, formatRelative, todayIso } from "@/lib/dates";
import { formatLongDate, formatRate } from "@/lib/format";
import { npr, nprWhole } from "@/lib/money";
import type { AttendanceCounts, AttendanceStatus, TimetableEntry } from "@/lib/types";
import { cn, getInitials } from "@/lib/utils";
import { Badge, Button, Card, ErrorState, RegisterCell, StatusPage } from "@/components/ui";
import { STATUS } from "@/features/attendance/status";
import { FamilyAbsenceCard } from "@/features/attendance/AbsenceRequests";
import { useFamily, type FamilyChild } from "./useFamily";
import type { PortalSection } from "./sections";

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export function FamilyPortal() {
  const { isStudent, children, child, loading, error, refetch } = useFamily();

  if (loading) return <PortalSkeleton />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!child) {
    return (
      <StatusPage
        icon={<UserX className="h-6 w-6" />}
        title={isStudent ? "Your student record isn't linked yet" : "No children linked to your account"}
        description="Ask the school office to link your account. Once they do, attendance, homework, results and fees appear here."
      />
    );
  }
  // Keyed by child: switching children resets every query and scroll position cleanly.
  return <ChildPortal key={child.id} child={child} isStudent={isStudent} siblings={children.length} />;
}

function ChildPortal({ child, isStudent, siblings }: { child: FamilyChild; isStudent: boolean; siblings: number }) {
  const { schoolId, can } = useAuth();
  const id = child.id;
  const today = todayIso();
  const from = daysAgoIso(30);
  const now = useMemo(() => new Date(), []);

  const attendance = useQuery({ queryKey: ["student-attendance", schoolId, id, from, today], enabled: can("attendance.read"), queryFn: () => attendanceApi.studentReport(id, from, today) });
  const homework = useQuery({ queryKey: ["student-assignments", schoolId, id], enabled: can("assignment.read"), queryFn: () => studentsApi.assignments(id) });
  const results = useQuery({ queryKey: ["student-results", schoolId, id], enabled: can("grade.read"), queryFn: () => studentsApi.results(id) });
  const fees = useQuery({ queryKey: ["student-finance", schoolId, id], enabled: can("fee.read"), queryFn: () => studentsApi.finance(id) });
  const timetable = useQuery({ queryKey: ["student-timetable", schoolId, id], enabled: can("timetable.read"), queryFn: () => studentsApi.timetable(id) });
  const notices = useQuery({ queryKey: ["dashboard-notices", schoolId], enabled: can("announcement.list"), queryFn: () => commsApi.listAnnouncements({ pageSize: 3 }) });

  const todayRecord = attendance.data?.records.find((r) => r.date.slice(0, 10) === today);
  const recent = (attendance.data?.records ?? []).slice(-14);
  const dayName = DAYS[now.getDay()]!;
  const lessonsOn = (day: string) => (timetable.data ?? []).filter((e) => e.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const todaysClasses = lessonsOn(dayName);
  const tomorrows = lessonsOn(DAYS[(now.getDay() + 1) % 7]!);
  const dueSoon = (homework.data ?? [])
    .filter((a) => a.status === "TODO" || a.status === "MISSING")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const urgent = dueSoon.filter((a) => a.status === "MISSING" || Date.parse(a.dueAt) - now.getTime() < 2 * 86_400_000);
  const latest = (results.data ?? []).filter((r) => r.exam.publishedAt).at(-1);
  const recentResult = latest && now.getTime() - Date.parse(latest.exam.publishedAt!) < 14 * 86_400_000;
  const nextDue = fees.data?.invoices.filter((i) => i.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const who = isStudent ? "You" : child.firstName;

  // Guardians keep the chosen child when opening a section.
  const to = (section: PortalSection) => `/my/${section}${isStudent ? "" : `?child=${id}`}`;
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const reportCard = async () => {
    if (!latest) return;
    try {
      await studentsApi.downloadReportCard(id, latest.exam.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not download the report card");
    }
  };


  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-medium text-primary" aria-hidden>
          {getInitials(child.name)}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-secondary">
            {formatLongDate(now)}
            {!isStudent && siblings > 1 && ` · one of your ${siblings} children`}
          </p>
          <h1 className="truncate text-2xl font-medium text-foreground">{isStudent ? `${greeting}, ${child.firstName}` : child.name}</h1>
          <p className="text-sm text-secondary">
            {child.className ?? "Not enrolled"}
            {child.rollNumber && ` · Roll ${child.rollNumber}`}
          </p>
        </div>
      </header>

      {/* What needs attention, most urgent first. Calm when there's nothing. */}
      <section aria-label="Needs attention" className="space-y-2">
        {todayRecord?.status === "ABSENT" && (
          <Alert tone="danger" icon={UserX} title={`${who} ${isStudent ? "were" : "was"} marked absent today`} body={todayRecord.remark ?? "If this is a mistake, please contact the class teacher."} />
        )}
        {fees.data && fees.data.overdue > 0 && (
          <Alert tone="danger" icon={Receipt} title={`${nprWhole(fees.data.overdue)} in fees is overdue`} body="Please pay at the school's accounts office. Your receipt appears here once it's recorded." href={to("fees")} />
        )}
        {urgent.slice(0, 2).map((a) => (
          <Alert
            key={a.id}
            tone="warning"
            icon={BookOpenCheck}
            title={a.status === "MISSING" ? `Missing: ${a.title}` : `${a.title} is due ${formatRelative(a.dueAt)}`}
            body={a.classSubject.subject.name}
            href={to("homework")}
          />
        ))}
        {recentResult && <Alert tone="success" icon={Award} title={`${latest!.exam.name} results are out`} body={`${formatRate(latest!.percent)}${latest!.band ? `, grade ${latest!.band}` : ""}`} href={to("results")} />}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {can("attendance.read") && (
          <Tile icon={CalendarCheck2} title="Attendance" href={to("attendance")} loading={attendance.isLoading}>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-3xl font-medium tabular-nums text-foreground">{formatRate(attendance.data?.rate)}</p>
                <p className="text-xs text-secondary">{attendanceDays(attendance.data?.counts)}Last 30 days · late counts as present</p>
              </div>
              <TodayStatus status={todayRecord?.status} />
            </div>
            {recent.length > 0 && (
              <ol className="mt-4 flex gap-1" aria-label="Last school days, oldest first">
                {recent.map((r) => (
                  <li
                    key={r.date}
                    className={cn("h-6 max-w-6 flex-1 rounded-sm",r.status === "ABSENT" ? "bg-danger" : r.status === "PRESENT" ? "bg-success" : r.status === "EXCUSED" ? "bg-info" : "bg-warning")}
                    title={`${formatDate(r.date, "EEE d MMM")}: ${STATUS[r.status].label}`}
                  >
                    <span className="sr-only">
                      {formatDate(r.date, "EEE d MMM")}: {STATUS[r.status].label}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Tile>
        )}

        {can("timetable.read") && (
          <Tile icon={CalendarClock} title="Today's classes" href={to("timetable")} moreLabel="Full week" loading={timetable.isLoading}>
            {dayName === "SATURDAY" ? (
              <p className="text-sm text-secondary">No school today. Enjoy the weekend.</p>
            ) : todaysClasses.length === 0 ? (
              <>
                <p className="text-sm text-secondary">No classes today.</p>
                {tomorrows.length > 0 && (
                  <>
                    <p className="mb-2 mt-3 text-xs font-medium text-muted-foreground">Tomorrow</p>
                    <Lessons entries={tomorrows} />
                  </>
                )}
              </>
            ) : (
              <Lessons entries={todaysClasses} />
            )}
          </Tile>
        )}

        {can("assignment.read") && (
          <Tile icon={BookOpenCheck} title="Homework" href={to("homework")} loading={homework.isLoading}>
            {dueSoon.length === 0 ? (
              <p className="text-sm text-secondary">All caught up. Nothing is due.</p>
            ) : (
              <ul className="space-y-2.5">
                {dueSoon.slice(0, 4).map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground">{a.title}</span>
                      <span className="block text-xs text-muted-foreground">{a.classSubject.subject.name}</span>
                    </span>
                    {a.status === "MISSING" ? <Badge variant="danger">Missing</Badge> : <span className="shrink-0 text-xs text-secondary">due {formatRelative(a.dueAt)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Tile>
        )}

        {can("grade.read") && (
          <Tile icon={Award} title="Latest result" href={to("results")} moreLabel="All results" loading={results.isLoading}>
            {!latest ? (
              <p className="text-sm text-secondary">No results published yet this year.</p>
            ) : (
              <>
                <p className="text-sm text-secondary">{latest.exam.name}</p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-3xl font-medium tabular-nums text-foreground">{formatRate(latest.percent)}</span>
                  {latest.band && <span className="text-lg font-medium text-primary">{latest.band}</span>}
                </div>
                <p className="text-xs text-secondary">
                  {latest.passed === false ? "Not passed in every subject" : "Passed"}
                  {latest.rank && latest.outOf && ` · rank ${latest.rank} of ${latest.outOf}`}
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void reportCard()}>
                  <FileText className="h-4 w-4" aria-hidden />
                  Report card PDF
                </Button>
              </>
            )}
          </Tile>
        )}

        {can("fee.read") && (
          <Tile icon={Receipt} title="Fees" href={to("fees")} moreLabel="Invoices and receipts" loading={fees.isLoading}>
            {!fees.data || fees.data.invoices.length === 0 ? (
              <p className="text-sm text-secondary">No fees billed yet this year.</p>
            ) : (
              <>
                <p className={cn("text-3xl font-medium tabular-nums", fees.data.balance === 0 ? "text-success" : fees.data.overdue > 0 ? "text-danger" : "text-foreground")}>{npr(fees.data.balance)}</p>
                <p className="text-xs text-secondary">
                  {fees.data.balance === 0 ? "All paid, thank you" : nextDue ? `Next due ${formatDate(nextDue.dueDate, "d MMM yyyy")} · ${nextDue.title}` : "Balance due"}
                </p>
                {fees.data.balance > 0 && (
                  <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-secondary">
                    Pay at the school&apos;s accounts office or by bank transfer, quoting invoice <span className="font-mono">{nextDue?.number}</span>. Online payment isn&apos;t available yet.
                  </p>
                )}
              </>
            )}
          </Tile>
        )}

        {!isStudent && can("attendance.read") && <FamilyAbsenceCard studentId={id} firstName={child.firstName} />}

        {can("announcement.list") && (
          <Tile icon={Megaphone} title="Notices" href="/announcements" moreLabel="All notices" loading={notices.isLoading}>
            {!notices.data?.data.length ? (
              <p className="text-sm text-secondary">No notices from the school yet.</p>
            ) : (
              <ul className="space-y-3">
                {notices.data.data.map((n) => (
                  <li key={n.id} className="text-sm">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                      <span className="truncate">{n.title}</span>
                    </p>
                    <p className="line-clamp-2 text-xs text-secondary">{n.body}</p>
                    <p className="text-2xs text-muted-foreground">{formatRelative(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Tile>
        )}
      </div>

    </div>
  );
}

/** "3 of 4 days · " so a rate from very few registers reads as what it is. Same rule as lib/attendance.ts. */
function attendanceDays(c: AttendanceCounts | undefined): string {
  if (!c) return "";
  const counted = Object.values(c).reduce((a, b) => a + (b ?? 0), 0) - (c.EXCUSED ?? 0);
  if (!counted) return "";
  const attended = (c.PRESENT ?? 0) + (c.LATE ?? 0) + (c.HALF_DAY ?? 0);
  return `${attended} of ${counted} ${counted === 1 ? "day" : "days"} · `;
}

function TodayStatus({ status }: { status: AttendanceStatus | undefined }) {
  return (
    <div className="flex items-center gap-3 text-right">
      <div>
        <p className="text-xs text-muted-foreground">Today</p>
        <p className={cn("text-sm font-medium", status ? STATUS[status].text : "text-secondary")}>{status ? STATUS[status].label : "Not marked yet"}</p>
      </div>
      <RegisterCell status={status ?? null} />
    </div>
  );
}

function Lessons({ entries }: { entries: TimetableEntry[] }) {
  return (
    <ol className="space-y-2">
      {entries.slice(0, 6).map((e) => (
        <li key={e.id} className="flex items-baseline gap-3 text-sm">
          <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{e.startTime}</span>
          <span className="min-w-0 flex-1 truncate font-medium text-foreground">{e.classSubject.subject.name}</span>
          {e.room && <span className="shrink-0 text-xs text-muted-foreground">{e.room.name}</span>}
        </li>
      ))}
    </ol>
  );
}

function Alert({ tone, icon: Icon, title, body, href }: { tone: "danger" | "warning" | "success"; icon: typeof AlertTriangle; title: string; body?: string; href?: string }) {
  const style = { danger: "border-danger/30 bg-danger-soft text-danger", warning: "border-warning/30 bg-warning-soft text-warning", success: "border-success/30 bg-success-soft text-success" }[tone];
  const inner = (
    <>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {body && <span className="block text-sm opacity-90">{body}</span>}
      </span>
      {href && <ChevronRight className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
    </>
  );
  const cls = cn("flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left", style);
  return href ? (
    <Link href={href} className={cn(cls, "transition-opacity duration-150 hover:opacity-90")}>
      {inner}
    </Link>
  ) : (
    <div role="status" className={cls}>
      {inner}
    </div>
  );
}

function Tile({
  icon: Icon,
  title,
  children,
  href,
  moreLabel = "See all",
  loading,
}: {
  icon: typeof AlertTriangle;
  title: string;
  children: React.ReactNode;
  href?: string;
  moreLabel?: string;
  loading?: boolean;
}) {
  return (
    <Card className="flex flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Icon className="h-4 w-4 text-primary" aria-hidden />
          {title}
        </h2>
        {href && (
          // The negative margins grow the tap target to 44px without moving the layout.
          <Link href={href} aria-label={`${moreLabel}: ${title}`} className="-my-3 -mr-2 inline-flex min-h-11 items-center gap-0.5 rounded px-2 text-xs font-medium text-primary hover:underline">
            {moreLabel}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </div>
      {loading ? (
        <div className="space-y-2 animate-pulse" aria-busy="true" aria-label={`Loading ${title.toLowerCase()}`}>
          <div className="h-8 w-24 rounded-md bg-muted" />
          <div className="h-3 w-40 rounded bg-muted" />
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </Card>
  );
}

function PortalSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-4">
        <div className="h-14 w-14 rounded-full bg-muted" />
        <div className="space-y-2">
          <div className="h-4 w-32 rounded bg-muted" />
          <div className="h-7 w-56 rounded-md bg-muted" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-40 rounded-lg border border-border bg-surface" />
        ))}
      </div>
    </div>
  );
}
