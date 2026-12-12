"use client";

import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  FileCheck2,
  Megaphone,
  Phone,
  Receipt,
  UserPlus,
  UserRoundPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { attendanceRate } from "@/lib/attendance";
import { formatRelative } from "@/lib/dates";
import { formatMonth, formatNumber, formatRate } from "@/lib/format";
import { npr, nprWhole } from "@/lib/money";
import type { Absentee, Announcement, DailyRow, ExamSummary, FinanceMonth, Overview } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, BarSeriesChart, Card, CardDescription, CardHeader, ErrorState, RegisterStrip } from "@/components/ui";

// ─── Shared panel frame ──────────────────────────────────────────────────────

type QueryLike = { isLoading: boolean; error: unknown; refetch: () => unknown };

export function Panel({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader>
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <div className="flex-1">{children}</div>
    </Card>
  );
}

/** Loading rows, then the error with a retry, then the content. */
function PanelBody({ query, rows = 4, children }: { query: QueryLike; rows?: number; children: React.ReactNode }) {
  if (query.isLoading) {
    return (
      <div className="space-y-3 p-5 animate-pulse" aria-busy="true" aria-label="Loading">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-8 rounded-md bg-muted" />
        ))}
      </div>
    );
  }
  if (query.error) {
    return (
      <div className="p-5">
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }
  return <>{children}</>;
}

function PanelEmpty({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <Icon className="mb-3 h-5 w-5 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-secondary">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1 rounded-md text-xs font-medium text-primary hover:underline">
      {children}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  );
}

function SmallButtonLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground shadow-2xs transition-colors duration-150 hover:bg-muted"
    >
      {children}
    </Link>
  );
}

// ─── Attendance today ────────────────────────────────────────────────────────

const REGISTER_LABEL = { SUBMITTED: "Submitted", DRAFT: "In progress", NOT_TAKEN: "Not taken" } as const;
const REGISTER_ORDER = { NOT_TAKEN: 0, DRAFT: 1, SUBMITTED: 2 } as const;

export function AttendanceTodayPanel({
  query,
  canTake,
  className,
  title = "Registers today",
  date,
}: {
  query: QueryLike & { data?: DailyRow[] };
  canTake: boolean;
  className?: string;
  title?: string;
  /** The day shown (omit for today); each section opens its register for that day. */
  date?: string;
}) {
  const registerHref = (sectionId: string) => `/attendance?tab=register&section=${sectionId}${date ? `&date=${date}` : ""}`;
  const rows = [...(query.data ?? [])].sort((a, b) => REGISTER_ORDER[a.status] - REGISTER_ORDER[b.status] || a.section.localeCompare(b.section));
  const submitted = rows.filter((r) => r.status === "SUBMITTED").length;

  return (
    <Panel
      className={className}
      title={title}
      description={rows.length ? `${submitted} of ${rows.length} sections submitted` : "Daily attendance by section"}
      action={canTake && rows.length > 0 ? <PanelLink href="/attendance">Take attendance</PanelLink> : undefined}
    >
      <PanelBody query={query} rows={5}>
        {rows.length === 0 ? (
          <PanelEmpty icon={ClipboardCheck} title="No sections this year" body="Registers appear here once the current year has classes and sections." action={<SmallButtonLink href="/sections">Add sections</SmallButtonLink>} />
        ) : (
          <>
            {/* The day's register: one ruled line per class, one tick per student, coloured by their mark. */}
            <ol className="divide-y divide-border lg:max-h-96 lg:overflow-y-auto">
              {rows.map((r) => {
                const rate = r.status === "NOT_TAKEN" ? null : attendanceRate(r.counts);
                const absent = r.counts.ABSENT ?? 0;
                return (
                  <li key={r.sectionId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto]">
                    <div className="min-w-0">
                      {canTake ? (
                        <Link href={registerHref(r.sectionId)} className="block truncate text-sm font-medium text-foreground hover:text-primary hover:underline">
                          {r.section}
                          <span className="sr-only">: open register</span>
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-foreground">{r.section}</p>
                      )}
                      <p className={cn("text-xs tabular-nums", r.status === "DRAFT" ? "text-warning" : "text-muted-foreground")}>
                        {REGISTER_LABEL[r.status]}
                        {r.status !== "NOT_TAKEN" && absent > 0 && ` · ${formatNumber(absent)} absent`}
                      </p>
                    </div>
                    <RegisterStrip counts={r.counts} enrolled={r.enrolled} className="order-last col-span-2 overflow-hidden sm:order-none sm:col-span-1" />
                    <span className={cn("w-12 text-right font-mono text-sm tabular-nums", rate === null ? "text-muted-foreground" : "text-foreground")}>{formatRate(rate)}</span>
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-5 py-3 text-xs text-muted-foreground" aria-hidden>
              {[
                ["bg-foreground/70", "Present"],
                ["bg-warning", "Late"],
                ["bg-info", "Excused"],
                ["bg-danger", "Absent"],
                ["border border-border-strong", "Not marked"],
              ].map(([fill, label]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <span className={cn("h-3 w-1.5 rounded-xs", fill)} />
                  {label}
                </span>
              ))}
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

export function AbsenteesPanel({ query, anySubmitted, title = "Absent today" }: { query: QueryLike & { data?: Absentee[] }; anySubmitted: boolean; title?: string }) {
  const list = query.data ?? [];
  return (
    <Panel
      title={title}
      description="With the guardian to call"
      action={list.length > 0 ? <Badge variant="danger">{formatNumber(list.length)}</Badge> : undefined}
    >
      <PanelBody query={query}>
        {list.length === 0 ? (
          <PanelEmpty
            icon={ClipboardCheck}
            title={anySubmitted ? "Everyone's in" : "Nothing yet"}
            body={anySubmitted ? "No student has been marked absent on today's submitted registers." : "Absences show here as teachers submit today's registers."}
          />
        ) : (
          <ul className="divide-y divide-border px-5 py-2 lg:max-h-96 lg:overflow-y-auto">
            {list.map((a) => {
              const g = a.contact?.guardian;
              return (
                <li key={`${a.student.id}-${a.section.id}`} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <Link href={`/students/${a.student.id}`} className="block truncate text-sm font-medium text-foreground hover:text-primary">
                      {a.student.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{a.section.name}</p>
                    {g ? (
                      <p className="truncate text-xs text-secondary">
                        {g.firstName} {g.lastName} ({a.contact!.relationship.toLowerCase()})
                        {g.phone && <span className="tabular-nums"> · {g.phone}</span>}
                      </p>
                    ) : (
                      <p className="text-xs text-warning">No guardian on record</p>
                    )}
                  </div>
                  {g?.phone && (
                    <a
                      href={`tel:${g.phone}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border text-foreground transition-colors duration-150 hover:bg-muted"
                      aria-label={`Call ${g.firstName} ${g.lastName} on ${g.phone}`}
                    >
                      <Phone className="h-4 w-4" aria-hidden />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}

// ─── Fees ────────────────────────────────────────────────────────────────────

export function FeesPanel({
  finance,
  months,
  canSeeDues,
  className,
}: {
  finance: Overview["finance"];
  months: QueryLike & { data?: FinanceMonth[] };
  canSeeDues: boolean;
  className?: string;
}) {
  const collectionRate = finance.billed ? (finance.collected / finance.billed) * 100 : null;
  // Always six months ending this one, so a single month of data still reads as a timeline.
  const byMonth = new Map((months.data ?? []).map((m) => [m.month.slice(0, 7), m]));
  const now = new Date();
  const chart = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 5 + i, 1));
    const key = d.toISOString().slice(0, 7);
    const m = byMonth.get(key);
    return { label: formatMonth(key), value: m?.net ?? 0, subLabel: `billed ${npr(m?.billed ?? 0)}` };
  });

  return (
    <Panel
      className={className}
      title="Fee collection"
      description="This academic year, net of refunds"
      action={canSeeDues ? <PanelLink href="/finance/reports">View dues</PanelLink> : undefined}
    >
      {finance.billed === 0 ? (
        <PanelEmpty icon={Receipt} title="No invoices yet" body="Set up a fee structure, then issue invoices to see collection here." action={<SmallButtonLink href="/finance/setup">Set up fees</SmallButtonLink>} />
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-1">
            <Figure label="Collected" value={nprWhole(finance.collected)} hint={collectionRate === null ? undefined : `${formatRate(collectionRate)} of ${nprWhole(finance.billed)} billed`} />
            <Figure label="Outstanding" value={nprWhole(finance.outstanding)} />
            <Figure label="Overdue" value={nprWhole(finance.overdue)} tone={finance.overdue > 0 ? "danger" : undefined} />
            <Figure label="This month" value={nprWhole(finance.collectedThisMonth)} />
          </dl>
          <div className="min-w-0">
            <PanelBody query={months} rows={1}>
              <BarSeriesChart data={chart} valueFormatter={nprWhole} height={180} emptyText="No payments recorded yet this year." />
              <ul className="sr-only">
                {chart.map((c) => (
                  <li key={c.label}>
                    {c.label}: {npr(c.value)} collected
                  </li>
                ))}
              </ul>
            </PanelBody>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Figure({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 text-base font-medium tabular-nums", tone === "danger" ? "text-danger" : "text-foreground")}>{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

// ─── Exams ───────────────────────────────────────────────────────────────────

export function ExamsPanel({
  query,
  latest,
  canCreate,
}: {
  query: QueryLike & { data?: ExamSummary[] };
  latest: Overview["exam"] | undefined;
  canCreate: boolean;
}) {
  const open = (query.data ?? []).filter((e) => !e.publishedAt);
  return (
    <Panel title="Exams" description="In progress this year, and the latest results" action={<PanelLink href="/exams">All exams</PanelLink>}>
      <PanelBody query={query} rows={3}>
        {open.length === 0 && !latest ? (
          <PanelEmpty
            icon={FileCheck2}
            title="No exams yet"
            body="Create an exam, add the sections sitting it, and teachers can start entering marks."
            action={canCreate ? <SmallButtonLink href="/exams">Create exam</SmallButtonLink> : undefined}
          />
        ) : (
          <div className="divide-y divide-border">
            {open.length > 0 && (
              <ul className="px-5 py-2">
                {open.slice(0, 4).map((e) => (
                  <li key={e.id}>
                    <Link href={`/exams/${e.id}`} className="group flex items-center gap-3 rounded-md py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">{e.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {e.term?.name ?? "No term"} · {formatNumber(e._count.subjects)} {e._count.subjects === 1 ? "subject" : "subjects"}
                        </p>
                      </div>
                      <Badge variant="warning">Marks open</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {latest && (
              <Link href={`/exams/${latest.id}`} className="group block px-5 py-4 transition-colors duration-150 hover:bg-muted/50">
                <p className="text-xs text-muted-foreground">Latest published · {formatRelative(latest.publishedAt)}</p>
                <p className="mt-0.5 truncate text-sm font-medium text-foreground group-hover:text-primary">{latest.name}</p>
                <dl className="mt-3 grid grid-cols-3 gap-3">
                  <Figure label="Students" value={formatNumber(latest.students)} />
                  <Figure label="Average" value={formatRate(latest.average)} />
                  <Figure label="Pass rate" value={formatRate(latest.passRate)} />
                </dl>
              </Link>
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}

// ─── Notices ─────────────────────────────────────────────────────────────────

const audienceLabel = (a: Announcement) =>
  a.audience === "SCHOOL" ? "Whole school" : a.audience === "GRADE" ? a.grade?.name ?? "A grade" : a.section ? `${a.section.grade.name} – ${a.section.name}` : "A section";

export function NoticesPanel({ query, canPost, className }: { query: QueryLike & { data?: { data: Announcement[] } }; canPost: boolean; className?: string }) {
  const list = query.data?.data ?? [];
  return (
    <Panel className={className} title="Notices" description="Latest announcements" action={list.length > 0 ? <PanelLink href="/announcements">All notices</PanelLink> : undefined}>
      <PanelBody query={query} rows={3}>
        {list.length === 0 ? (
          <PanelEmpty
            icon={Megaphone}
            title="No notices yet"
            body="Announcements to the whole school, a grade or a section show up here."
            action={canPost ? <SmallButtonLink href="/announcements">Post a notice</SmallButtonLink> : undefined}
          />
        ) : (
          <ul className="divide-y divide-border px-5 py-2">
            {list.map((a) => (
              <li key={a.id} className="py-3">
                <Link href="/announcements" className="group block">
                  <div className="flex items-center gap-2">
                    {!a.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">{a.title}</p>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-secondary">{a.body}</p>
                  <p className="mt-1 text-2xs text-muted-foreground">
                    {audienceLabel(a)} · {formatRelative(a.createdAt)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}

// ─── Quick actions ───────────────────────────────────────────────────────────

export type QuickAction = { href: string; label: string; icon: LucideIcon; allowed: boolean };

export const QUICK_ACTIONS = (can: (p: string) => boolean): QuickAction[] => [
  { href: "/attendance", label: "Take attendance", icon: ClipboardCheck, allowed: can("attendance.create") },
  // ?new=1 opens the page's create form straight away.
  { href: "/students?new=1", label: "Admit a student", icon: UserPlus, allowed: can("student.create") },
  { href: "/finance", label: "Record a payment", icon: Wallet, allowed: can("fee.collect") },
  { href: "/announcements?new=1", label: "Post a notice", icon: Megaphone, allowed: can("announcement.create") },
  { href: "/exams?new=1", label: "Create an exam", icon: FileCheck2, allowed: can("grade.publish") },
  { href: "/teachers?new=1", label: "Add staff", icon: UserRoundPlus, allowed: can("teacher.create") },
];

export function QuickActionsPanel({ actions }: { actions: QuickAction[] }) {
  const list = actions.filter((a) => a.allowed);
  if (!list.length) return null;
  return (
    <Panel title="Quick actions" className="order-first lg:order-none">
      <ul className="grid grid-cols-2 gap-2 p-4">
        {list.map((a) => (
          <li key={a.href + a.label}>
            <Link
              href={a.href}
              className="flex h-full flex-col gap-2 rounded-md border border-border p-3 text-sm font-medium text-foreground transition-[background-color,border-color] duration-150 hover:border-border-strong hover:bg-muted"
            >
              <a.icon className="h-4 w-4 text-primary" aria-hidden />
              {a.label}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
