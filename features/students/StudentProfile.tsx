"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, Pencil, Phone, Plus, Trash2, UserX } from "lucide-react";
import { academicApi, api, attendanceApi, guardiansApi, studentsApi, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysAgoIso, formatDate, todayIso } from "@/lib/dates";
import { formatRate } from "@/lib/format";
import { nprWhole } from "@/lib/money";
import type { Student } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { humanize } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  StatCard,
  StatusPage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  statusBadgeVariant,
} from "@/components/ui";
import { AttendanceHistoryPanel } from "@/components/shared/AttendanceHistory";
import { ReportCardsPanel } from "@/components/shared/ReportCardsPanel";
import { HomeworkPanel } from "@/components/shared/HomeworkPanel";
import { FeeStatementPanel } from "@/components/shared/FeeStatementPanel";
import { StudentDocumentsPanel } from "@/components/shared/DocumentsPanel";
import { WeekGrid } from "@/components/shared/WeekGrid";
import { Panel } from "@/features/dashboard/admin/panels";
import { Avatar, studentName } from "./columns";
import { EditStudentDialog, EnrollStudentDialog, LinkGuardianDialog, LinkStudentUserDialog } from "./ProfileDialogs";

const TABS = { tab: "overview" };

/** "12 days recorded · 1 absent": a rate means little without how many days are behind it. */
function attendanceHint(c: Record<string, number | undefined>): string {
  const days = Object.values(c).reduce<number>((a, b) => a + (b ?? 0), 0);
  if (!days) return "No registers yet";
  return `${days} ${days === 1 ? "day" : "days"} recorded · ${c.ABSENT ?? 0} absent`;
}

function ageFrom(dob: string): number {
  const d = new Date(dob);
  const now = new Date();
  return now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

export function StudentProfile() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [{ tab }, setTab] = useUrlState(TABS);
  const [dialog, setDialog] = useState<null | "edit" | "user" | "guardian" | "enrol">(null);
  const [unlink, setUnlink] = useState<{ id: string; name: string } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["student", schoolId, id] });

  const student = useQuery({ queryKey: ["student", schoolId, id], queryFn: () => studentsApi.get(id) });
  // Same keys as the tab panels, so opening a tab reuses these instead of fetching again.
  const from = daysAgoIso(30);
  const to = todayIso();
  const attendance = useQuery({
    queryKey: ["student-attendance", schoolId, id, from, to],
    enabled: can("attendance.read"),
    queryFn: () => attendanceApi.studentReport(id, from, to),
  });
  const finance = useQuery({ queryKey: ["student-finance", schoolId, id], enabled: can("fee.read"), queryFn: () => studentsApi.finance(id) });
  const results = useQuery({ queryKey: ["student-results", schoolId, id], enabled: can("grade.read"), queryFn: () => studentsApi.results(id) });
  const timetable = useQuery({ queryKey: ["student-timetable", schoolId, id], enabled: can("timetable.read") && tab === "timetable", queryFn: () => studentsApi.timetable(id) });
  const guardians = useQuery({
    queryKey: ["guardians-all", schoolId],
    enabled: can("guardian.list") && dialog === "guardian",
    queryFn: () => api.listAll((page) => guardiansApi.list({ pageSize: 100, page })),
  });
  const sections = useQuery({ queryKey: ["sections", schoolId], enabled: can("classroom.list") && dialog === "enrol", queryFn: () => academicApi.listSections() });

  const unlinkGuardian = useMutation({
    mutationFn: (guardianId: string) => studentsApi.unlinkGuardian(id, guardianId),
    onSuccess: () => {
      toast.success("Guardian unlinked");
      setUnlink(null);
      void refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (student.isLoading) return <ProfileSkeleton />;
  if (student.error instanceof ApiError && student.error.status === 404) {
    return (
      <StatusPage
        code="404"
        icon={<UserX className="h-6 w-6" />}
        title="Student not found"
        description="This student doesn't exist in this school, or was removed."
        actions={
          <Button asChild variant="outline">
            <Link href="/students">Back to students</Link>
          </Button>
        }
      />
    );
  }
  if (student.error || !student.data) return <ErrorState error={student.error ?? "Could not load this student"} onRetry={() => void student.refetch()} />;

  const s: Student = student.data;
  const canEdit = can("student.update");
  const current = s.enrollments.find((e) => e.status === "ACTIVE");
  const latest = results.data?.filter((r) => r.exam.publishedAt).at(-1);
  const primary = s.guardians?.find((g) => g.isPrimary) ?? s.guardians?.[0];

  const facts = [
    s.admissionNumber && { label: "Admission no.", value: <span className="font-mono">{s.admissionNumber}</span> },
    { label: "Class", value: current ? `${current.section.grade.name} – ${current.section.name}${current.rollNumber ? ` · Roll ${current.rollNumber}` : ""}` : "Not enrolled" },
    s.dateOfBirth && { label: "Age", value: `${ageFrom(s.dateOfBirth)} (born ${formatDate(s.dateOfBirth, "d MMM yyyy")})` },
    s.gender && { label: "Gender", value: humanize(s.gender) },
  ].filter(Boolean) as { label: string; value: React.ReactNode }[];

  const tabs = [
    { value: "overview", label: "Overview", show: true },
    { value: "attendance", label: "Attendance", show: can("attendance.read") },
    { value: "results", label: "Results", show: can("grade.read") },
    { value: "fees", label: "Fees", show: can("fee.read") },
    { value: "homework", label: "Homework", show: can("assignment.read") },
    { value: "documents", label: "Documents", show: can("document.read") },
    { value: "guardians", label: `Guardians${s.guardians?.length ? ` (${s.guardians.length})` : ""}`, show: true },
    { value: "timetable", label: "Timetable", show: can("timetable.read") },
  ].filter((t) => t.show);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : "overview";

  return (
    <div className="space-y-6">
      <Link href="/students" className="inline-flex items-center gap-1.5 rounded-md text-sm text-secondary hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Students
      </Link>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Avatar name={studentName(s)} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-medium text-foreground">{studentName(s)}</h1>
              <Badge variant={statusBadgeVariant(s.status)}>{humanize(s.status)}</Badge>
            </div>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {facts.map((f) => (
                <div key={f.label} className="flex gap-1.5">
                  <dt className="text-muted-foreground">{f.label}</dt>
                  <dd className="text-foreground">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        {canEdit && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog("user")}>
              <KeyRound className="h-4 w-4" aria-hidden />
              {s.userId ? "Portal login" : "Give portal login"}
            </Button>
            <Button onClick={() => setDialog("edit")}>
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Button>
          </div>
        )}
      </header>

      {(can("attendance.read") || can("fee.read") || can("grade.read")) && (
        <section aria-label="At a glance" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {can("attendance.read") && (
            <StatCard
              label="Attendance, last 30 days"
              loading={attendance.isLoading}
              value={formatRate(attendance.data?.rate)}
              hint={attendance.data ? attendanceHint(attendance.data.counts) : undefined}
              tone={attendance.data?.rate != null && attendance.data.rate < 85 ? "warning" : "default"}
            />
          )}
          {can("fee.read") && (
            <StatCard
              label="Fee balance"
              loading={finance.isLoading}
              value={finance.data ? nprWhole(finance.data.balance) : "—"}
              hint={finance.data ? (finance.data.overdue > 0 ? `${nprWhole(finance.data.overdue)} overdue` : "Nothing overdue") : undefined}
              tone={finance.data && finance.data.overdue > 0 ? "danger" : "default"}
            />
          )}
          {can("grade.read") && (
            <StatCard
              label="Latest result"
              loading={results.isLoading}
              value={latest ? formatRate(latest.percent) : "—"}
              hint={latest ? `${latest.exam.name}${latest.band ? ` · ${latest.band}` : ""}` : "No published results yet"}
              className="col-span-2 lg:col-span-1"
            />
          )}
        </section>
      )}

      <Tabs value={activeTab} onValueChange={(v) => setTab({ tab: v })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-max flex-nowrap">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="grid gap-6 lg:grid-cols-3">
          <Panel title="Details" className="lg:col-span-2">
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
              <Detail label="Full name" value={studentName(s)} />
              <Detail label="Admission number" value={s.admissionNumber ?? "Not set"} mono={!!s.admissionNumber} />
              <Detail label="Date of birth" value={s.dateOfBirth ? formatDate(s.dateOfBirth, "d MMMM yyyy") : "Not set"} />
              <Detail label="Gender" value={s.gender ? humanize(s.gender) : "Not set"} />
              <Detail label="Email" value={s.email ?? "None"} />
              <Detail label="Portal login" value={s.userId ? "Linked, can sign in" : "Not set up"} />
            </dl>
          </Panel>

          <Panel title="Primary contact" action={s.guardians?.length ? <TabLink onClick={() => setTab({ tab: "guardians" })}>All guardians</TabLink> : undefined}>
            {primary ? (
              <div className="space-y-3 p-5">
                <div>
                  <Link href={`/guardians/${primary.guardian.id}`} className="font-medium text-foreground hover:text-primary">
                    {primary.guardian.firstName} {primary.guardian.lastName}
                  </Link>
                  <p className="text-sm text-secondary">{primary.relationship}</p>
                </div>
                {primary.guardian.phone && (
                  <Button asChild variant="outline" className="w-full justify-start">
                    <a href={`tel:${primary.guardian.phone}`}>
                      <Phone className="h-4 w-4" aria-hidden />
                      <span className="tabular-nums">{primary.guardian.phone}</span>
                    </a>
                  </Button>
                )}
                {primary.guardian.email && <p className="truncate text-sm text-secondary">{primary.guardian.email}</p>}
              </div>
            ) : (
              <div className="p-5 text-center">
                <p className="text-sm text-secondary">No guardian linked yet. Families can&apos;t get absence alerts until one is.</p>
                {canEdit && (
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setDialog("guardian")}>
                    <Plus className="h-4 w-4" aria-hidden />
                    Link guardian
                  </Button>
                )}
              </div>
            )}
          </Panel>

          <Panel
            title="Enrolment history"
            className="lg:col-span-3"
            action={
              can("enrollment.create") && !current ? (
                <Button size="sm" variant="outline" onClick={() => setDialog("enrol")}>
                  <Plus className="h-4 w-4" aria-hidden />
                  Enrol
                </Button>
              ) : undefined
            }
          >
            {s.enrollments.length === 0 ? (
              <p className="p-5 text-sm text-secondary">Not enrolled in any class yet.</p>
            ) : (
              <ol className="divide-y divide-border">
                {s.enrollments.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/sections/${e.section.id}`} className="font-medium text-foreground hover:text-primary">
                        {e.section.grade.name} – {e.section.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {e.academicYear?.name}
                        {e.rollNumber && ` · Roll ${e.rollNumber}`}
                        {e.enrolledAt && ` · from ${formatDate(e.enrolledAt, "d MMM yyyy")}`}
                      </p>
                    </div>
                    {e.status && <Badge variant={statusBadgeVariant(e.status)}>{humanize(e.status)}</Badge>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </TabsContent>

        {can("attendance.read") && (
          <TabsContent value="attendance">
            <AttendanceHistoryPanel studentId={s.id} />
          </TabsContent>
        )}
        {can("grade.read") && (
          <TabsContent value="results">
            <ReportCardsPanel studentId={s.id} />
          </TabsContent>
        )}
        {can("fee.read") && (
          <TabsContent value="fees">
            <FeeStatementPanel studentId={s.id} />
          </TabsContent>
        )}
        {can("assignment.read") && (
          <TabsContent value="homework">
            <HomeworkPanel studentId={s.id} canSubmit={false} />
          </TabsContent>
        )}
        {can("document.read") && (
          <TabsContent value="documents">
            <StudentDocumentsPanel studentId={s.id} />
          </TabsContent>
        )}

        <TabsContent value="guardians">
          <Panel
            title="Guardians"
            description="Who gets alerts, who to call in an emergency, and who may collect the student"
            action={
              canEdit ? (
                <Button size="sm" variant="outline" onClick={() => setDialog("guardian")}>
                  <Plus className="h-4 w-4" aria-hidden />
                  Link guardian
                </Button>
              ) : undefined
            }
          >
            {!s.guardians?.length ? (
              <p className="p-5 text-sm text-secondary">No guardians linked yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {s.guardians.map((g) => (
                  <li key={g.guardian.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/guardians/${g.guardian.id}`} className="font-medium text-foreground hover:text-primary">
                          {g.guardian.firstName} {g.guardian.lastName}
                        </Link>
                        <span className="text-sm text-secondary">{g.relationship}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {g.isPrimary && <Badge variant="primary">Primary</Badge>}
                        {g.isEmergencyContact && <Badge variant="warning">Emergency contact</Badge>}
                        {g.canPickUp && <Badge variant="success">Can collect</Badge>}
                      </div>
                      <p className="mt-1.5 text-sm text-secondary tabular-nums">{[g.guardian.phone, g.guardian.email].filter(Boolean).join(" · ") || "No contact details"}</p>
                    </div>
                    <div className="flex gap-2">
                      {g.guardian.phone && (
                        <Button asChild variant="outline" size="icon">
                          <a href={`tel:${g.guardian.phone}`} aria-label={`Call ${g.guardian.firstName} ${g.guardian.lastName}`}>
                            <Phone className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-danger hover:bg-danger-soft"
                          aria-label={`Unlink ${g.guardian.firstName} ${g.guardian.lastName}`}
                          onClick={() => setUnlink({ id: g.guardian.id, name: `${g.guardian.firstName} ${g.guardian.lastName}` })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        {can("timetable.read") && (
          <TabsContent value="timetable">
            <Card className="p-5">
              {timetable.isLoading ? <div className="h-64 animate-pulse rounded-md bg-muted" /> : timetable.error ? <ErrorState error={timetable.error} onRetry={() => void timetable.refetch()} /> : <WeekGrid entries={timetable.data ?? []} mode="section" />}
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {dialog === "edit" && <EditStudentDialog student={s} onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === "user" && <LinkStudentUserDialog studentId={s.id} onClose={() => setDialog(null)} onLinked={refresh} />}
      {dialog === "guardian" && <LinkGuardianDialog studentId={s.id} guardians={guardians.data?.data ?? []} onClose={() => setDialog(null)} onLinked={refresh} />}
      {dialog === "enrol" && <EnrollStudentDialog studentId={s.id} sections={sections.data ?? []} onClose={() => setDialog(null)} onEnrolled={refresh} />}

      <ConfirmDialog
        open={!!unlink}
        onOpenChange={(o) => !o && setUnlink(null)}
        title={`Unlink ${unlink?.name ?? ""}?`}
        description="They stop getting this student's alerts and lose portal access to them. The guardian's own record is kept."
        confirmLabel="Unlink"
        loading={unlinkGuardian.isPending}
        onConfirm={() => unlink && unlinkGuardian.mutate(unlink.id)}
      />
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={mono ? "mt-0.5 font-mono text-sm text-foreground" : "mt-0.5 text-sm text-foreground"}>{value}</dd>
    </div>
  );
}

function TabLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md text-xs font-medium text-primary hover:underline">
      {children}
    </button>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading student">
      <div className="h-4 w-24 rounded bg-muted" />
      <div className="flex items-center gap-4">
        <div className="h-14 w-14 rounded-full bg-muted" />
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-md bg-muted" />
          <div className="h-4 w-80 rounded bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-lg border border-border bg-surface" />
        ))}
      </div>
      <div className="h-10 w-full max-w-xl rounded-md bg-muted" />
      <div className="h-64 rounded-lg border border-border bg-surface" />
    </div>
  );
}
