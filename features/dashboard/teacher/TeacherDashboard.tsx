"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import { BookOpenCheck, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck, FileCheck2, Layers, Plus } from "lucide-react";
import { academicApi, assignmentsApi, attendanceApi, examsApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative, todayIso } from "@/lib/dates";
import { formatLongDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorState } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
type Todo = { key: string; icon: typeof ClipboardCheck; title: string; detail: string; href: string; action: string; tone: "primary" | "warning" };

export function TeacherDashboard() {
  const { schoolId, can, me } = useAuth();
  const now = useMemo(() => new Date(), []);
  const today = todayIso();
  const dayName = DAYS[now.getDay()]!;
  const clock = formatDate(now, "HH:mm");

  const profile = useQuery({ queryKey: ["teacher-me", schoolId], queryFn: () => teachersApi.me() });
  const sections = useQuery({ queryKey: ["teacher-my-sections", schoolId], queryFn: () => teachersApi.mySections() });
  const lessons = useQuery({ queryKey: ["my-timetable", schoolId, dayName], enabled: can("timetable.read"), queryFn: () => academicApi.myTimetable(dayName) });
  const homework = useQuery({ queryKey: ["assignments", schoolId, "mine"], enabled: can("assignment.list"), queryFn: () => assignmentsApi.list() });
  const exams = useQuery({ queryKey: ["exams", schoolId, "current"], enabled: can("grade.list"), queryFn: () => examsApi.list() });

  // Registers: only the classes this teacher is class teacher of; that's whose job the register is.
  const mine = (sections.data ?? []).filter((s) => s.classTeacher && s.classTeacher.id === profile.data?.id);
  const registers = useQueries({
    queries: mine.map((s) => ({
      queryKey: ["attendance-register", schoolId, s.id, today],
      enabled: can("attendance.create") && dayName !== "SATURDAY",
      queryFn: () => attendanceApi.getRegister(s.id, today),
    })),
  });
  // Marks: papers that are this teacher's, in exams still open, with marks still missing.
  const open = (exams.data ?? []).filter((e) => !e.publishedAt);
  const details = useQueries({ queries: open.map((e) => ({ queryKey: ["exam", schoolId, e.id], queryFn: () => examsApi.get(e.id) })) });
  const size = new Map((sections.data ?? []).map((s) => [s.id, s._count.enrollments]));

  const todos: Todo[] = [
    ...mine.flatMap((s, i) => {
      const reg = registers[i]?.data;
      if (!reg || reg.status === "SUBMITTED") return [];
      return [{ key: `reg-${s.id}`, icon: ClipboardCheck, title: `Register for ${s.grade.name} – ${s.name}`, detail: reg.status === "DRAFT" ? "Draft saved, not submitted" : "Not taken yet today", href: `/attendance?section=${s.id}`, action: reg.status === "DRAFT" ? "Finish" : "Take", tone: "warning" as const }];
    }),
    ...details.flatMap((d) =>
      (d.data?.subjects ?? [])
        .filter((p) => p.classSubject.teacher?.user.id === me?.id)
        .map((p) => ({ p, left: (size.get(p.classSubject.section.id) ?? 0) - p._count.marks }))
        .filter(({ left }) => left > 0)
        .map(({ p, left }) => ({
          key: `marks-${p.id}`,
          icon: FileCheck2,
          title: `${p.classSubject.subject.name} marks, ${p.classSubject.section.grade.name} – ${p.classSubject.section.name}`,
          detail: `${d.data!.name} · ${formatNumber(left)} still to enter`,
          href: `/exams/${d.data!.id}/marks/${p.id}`,
          action: "Enter",
          tone: "primary" as const,
        }))
    ),
    ...(homework.data ?? [])
      .filter((a) => (a.toGrade ?? 0) > 0)
      .map((a) => ({
        key: `hw-${a.id}`,
        icon: BookOpenCheck,
        title: `Mark ${a.title}`,
        detail: `${a.classSubject.section.grade.name} – ${a.classSubject.section.name} · ${formatNumber(a.toGrade!)} handed in, waiting for marks`,
        href: `/assignments/${a.id}`,
        action: "Mark",
        tone: "primary" as const,
      })),
  ];
  const todosLoading = profile.isLoading || sections.isLoading || registers.some((r) => r.isLoading) || details.some((d) => d.isLoading) || homework.isLoading;

  const schedule = [...(lessons.data ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const nowIndex = schedule.findIndex((l) => l.startTime <= clock && clock < l.endTime);
  const nextIndex = schedule.findIndex((l) => l.startTime > clock);
  const upcoming = (homework.data ?? []).filter((a) => Date.parse(a.dueAt) >= now.getTime()).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 5);

  if (profile.error) return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">{formatLongDate(now)}</h1>
          <p className="mt-1 text-sm text-secondary">
            {profile.data?.designation ?? "Teacher"}
            {sections.data && ` · ${sections.data.length} ${sections.data.length === 1 ? "class" : "classes"} this year`}
          </p>
        </div>
        {can("assignment.create") && (
          <Button asChild variant="outline">
            <Link href="/assignments">
              <Plus className="h-4 w-4" aria-hidden />
              Set homework
            </Link>
          </Button>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Panel title="To do" description="Registers, marks and homework waiting on you" className="lg:col-span-3">
          {todosLoading ? (
            <div className="space-y-2 p-5 animate-pulse" aria-busy="true" aria-label="Loading your to-do list">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 rounded-md bg-muted" />
              ))}
            </div>
          ) : todos.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <CheckCircle2 className="mb-3 h-8 w-8 text-success" aria-hidden />
              <p className="text-sm font-medium text-foreground">You&apos;re all caught up</p>
              <p className="mt-1 text-sm text-secondary">Registers are in, marks are entered and homework is marked.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {todos.map((t) => (
                <li key={t.key}>
                  <Link href={t.href} className="group flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-muted/50">
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", t.tone === "warning" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary")} aria-hidden>
                      <t.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground sm:truncate">{t.title}</span>
                      <span className="block text-xs text-secondary sm:truncate">{t.detail}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary group-hover:underline">
                      {t.action}
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Today's lessons" description={dayName === "SATURDAY" ? "No school today" : formatDate(now, "EEEE")} className="lg:col-span-2" action={<Link href="/my-classes" className="text-xs font-medium text-primary hover:underline">Full week</Link>}>
          {lessons.isLoading ? (
            <div className="space-y-2 p-5 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 rounded-md bg-muted" />
              ))}
            </div>
          ) : lessons.error ? (
            <div className="p-5">
              <ErrorState error={lessons.error} onRetry={() => void lessons.refetch()} />
            </div>
          ) : schedule.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-8 text-sm text-secondary">
              <CalendarClock className="h-4 w-4" aria-hidden />
              No lessons on your timetable today.
            </p>
          ) : (
            <ol className="divide-y divide-border">
              {schedule.map((l, i) => {
                const past = l.endTime <= clock;
                return (
                  <li key={l.id} className={cn("flex items-center gap-3 px-5 py-2.5", i === nowIndex && "bg-primary-soft", past && "opacity-60")}>
                    <span className="w-24 shrink-0 text-xs tabular-nums text-secondary">
                      {l.startTime}–{l.endTime}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{l.classSubject.subject.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {l.section.grade.name} – {l.section.name}
                        {l.room && ` · ${l.room.name}`}
                      </span>
                    </span>
                    {i === nowIndex ? <Badge variant="primary">Now</Badge> : i === nextIndex && nowIndex === -1 ? <Badge variant="neutral">Next</Badge> : null}
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel title="My classes" className="lg:col-span-3">
          {sections.isLoading ? (
            <div className="h-24 animate-pulse bg-muted/40" />
          ) : !sections.data?.length ? (
            <p className="px-5 py-8 text-sm text-secondary">You aren&apos;t assigned to any classes this year yet. A school administrator assigns teachers to classes and subjects.</p>
          ) : (
            <ul className="divide-y divide-border">
              {sections.data.map((s) => (
                <li key={s.id}>
                  <Link href={`/sections/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-muted/50">
                    <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {s.grade.name} – {s.name}
                      </span>
                      <span className="block text-xs text-secondary">
                        {formatNumber(s._count.enrollments)} students{s.classTeacher?.id === profile.data?.id && " · you're the class teacher"}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {can("assignment.list") && (
          <Panel title="Homework you've set" description="Due next" className="lg:col-span-2" action={<Link href="/assignments" className="text-xs font-medium text-primary hover:underline">All homework</Link>}>
            {homework.isLoading ? (
              <div className="h-24 animate-pulse bg-muted/40" />
            ) : upcoming.length === 0 ? (
              <p className="px-5 py-8 text-sm text-secondary">Nothing due. Set homework and students see it in their portal right away.</p>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((a) => (
                  <li key={a.id}>
                    <Link href={`/assignments/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{a.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {a.classSubject.section.grade.name} – {a.classSubject.section.name} · due {formatRelative(a.dueAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-secondary">{formatNumber(a._count.submissions)} in</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

    </div>
  );
}
