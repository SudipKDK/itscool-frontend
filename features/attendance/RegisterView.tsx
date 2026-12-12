"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ClipboardCheck, Keyboard, Lock, Pencil, RotateCcw } from "lucide-react";
import { attendanceApi, schoolsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, todayIso } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { AttendanceStatus, Register, Section } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AlertBanner, Badge, Button, ConfirmDialog, ErrorState, Input, NativeSelect, RegisterCell } from "@/components/ui";
import { useStoredState } from "@/components/data-table/SavedViews";
import { CorrectDialog } from "./CorrectDialog";
import { ORDER, STATUS, statusForKey } from "./status";

type Entry = { status: AttendanceStatus; remark: string };

/** What a row starts as: what's saved, else Excused for an approved absence request, else present. */
const initial = (st: { status: AttendanceStatus | null; remark: string | null; excuse?: string | null }): Entry =>
  st.status ? { status: st.status, remark: st.remark ?? "" } : st.excuse ? { status: "EXCUSED", remark: `Family: ${st.excuse}`.slice(0, 200) } : { status: "PRESENT", remark: "" };
type Student = Register["students"][number];

const shiftDay = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return formatDate(d, "yyyy-MM-dd");
};

export function RegisterView({ sections, sectionId, date, onChange }: { sections: Section[]; sectionId: string; date: string; onChange: (p: { section?: string; date?: string }) => void }) {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const today = todayIso();
  const key = ["attendance-register", schoolId, sectionId, date];

  const register = useQuery({ queryKey: key, enabled: !!sectionId, queryFn: () => attendanceApi.getRegister(sectionId, date) });
  const holiday = useQuery({ queryKey: ["holidays", schoolId, date, date], queryFn: () => schoolsApi.holidays(date, date) }).data?.[0];

  // Unsaved marks survive a refresh or a dropped connection: kept in this browser until saved.
  const [draft, setDraft] = useStoredState<Record<string, Entry>>(`itscool.register.${schoolId}.${sectionId}.${date}`, {});
  const submitted = register.data?.status === "SUBMITTED";
  // Only the class teacher (or an admin) takes it, and not on Saturdays, holidays or (for teachers) long after.
  const closedReason = register.data?.closedReason ?? null;
  const canTake = (register.data?.canTake ?? true) && !closedReason;
  const readOnly = submitted || !canTake;
  const dirty = !readOnly && Object.keys(draft).length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Everyone starts Present; the teacher only touches the exceptions.
  const rows = useMemo(
    () =>
      [...(register.data?.students ?? [])]
        // Roll numbers are text ("1", "10", "2"): sort them the way a teacher reads them, 1, 2, … 10. No roll number goes last,
        // and students who left the class go after everyone (keyboard navigation never steps over them).
        .sort((a, b) => Number(b.enrolled) - Number(a.enrolled) || (a.rollNumber ?? "\uffff").localeCompare(b.rollNumber ?? "\uffff", undefined, { numeric: true }) || a.lastName.localeCompare(b.lastName))
        .map((st) => ({
          ...st,
          entry: draft[st.id] ?? initial(st),
        })),
    [register.data, draft]
  );
  const counts = useMemo(() => {
    const c = Object.fromEntries(ORDER.map((s) => [s, 0])) as Record<AttendanceStatus, number>;
    // A draft only submits enrolled students; a submitted register's history counts everyone on it.
    for (const r of rows) if (submitted || r.enrolled) c[r.entry.status]++;
    return c;
  }, [rows, submitted]);

  const mark = (st: Student, patch: Partial<Entry>) => {
    const current = draft[st.id] ?? initial(st);
    setDraft({ ...draft, [st.id]: { ...current, ...patch } });
  };

  const save = useMutation({
    mutationFn: (submit: boolean) =>
      attendanceApi.saveRegister(sectionId, date, {
        records: rows.filter((r) => r.enrolled).map((r) => ({ studentId: r.id, status: r.entry.status, remark: r.entry.remark.trim() || null })),
        submit,
      }),
    onSuccess: (_d, submit) => {
      setDraft({});
      toast.success(submit ? "Register submitted" : "Draft saved");
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["attendance-daily", schoolId] });
      void qc.invalidateQueries({ queryKey: ["attendance-absentees", schoolId] });
      setConfirm(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [confirm, setConfirm] = useState(false);
  const [correcting, setCorrecting] = useState<Student | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  /** ↑/↓ move between students; P A L H E set the focused student's status. */
  const onKeyDown = (e: React.KeyboardEvent<HTMLOListElement>) => {
    if (readOnly || (e.target as HTMLElement).tagName === "INPUT" || e.metaKey || e.ctrlKey || e.altKey) return;
    const rowsEls = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    const index = rowsEls.findIndex((el) => el.contains(document.activeElement));
    if (index < 0) return;
    const focusRow = (i: number) => rowsEls[i]?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
    if (e.key === "ArrowDown" || e.key === "j") {
      e.preventDefault();
      focusRow(Math.min(index + 1, rowsEls.length - 1));
    } else if (e.key === "ArrowUp" || e.key === "k") {
      e.preventDefault();
      focusRow(Math.max(index - 1, 0));
    } else {
      const status = statusForKey(e.key);
      if (!status) return;
      e.preventDefault();
      mark(rows[index]!, { status });
      // Move on, like ticking down a paper register.
      requestAnimationFrame(() => focusRow(Math.min(index + 1, rowsEls.length - 1)));
    }
  };

  const section = sections.find((s) => s.id === sectionId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 space-y-1 sm:max-w-xs">
          <span className="block text-xs font-medium text-foreground">Class</span>
          <NativeSelect
            value={sectionId}
            onChange={(e) => onChange({ section: e.target.value })}
            placeholder={sections.length ? undefined : "No classes available"}
            options={sections.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))}
          />
        </label>
        <div className="space-y-1">
          <span className="block text-xs font-medium text-foreground" id="register-date">
            Date
          </span>
          <div className="flex items-center gap-1" role="group" aria-labelledby="register-date">
            <Button variant="outline" size="icon" onClick={() => onChange({ date: shiftDay(date, -1) })} aria-label="Previous day">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Input type="date" value={date} max={today} onChange={(e) => e.target.value && onChange({ date: e.target.value })} className="w-40" aria-label="Register date" />
            <Button variant="outline" size="icon" disabled={date >= today} onClick={() => onChange({ date: shiftDay(date, 1) })} aria-label="Next day">
              <ChevronRight className="h-4 w-4" />
            </Button>
            {date !== today && (
              <Button variant="ghost" size="sm" onClick={() => onChange({ date: today })}>
                Today
              </Button>
            )}
          </div>
        </div>
      </div>

      {holiday && (
        <AlertBanner tone="warning" title={`${formatDate(`${date}T00:00:00`, "EEEE d MMMM")} is a holiday: ${holiday.name}`}>
          No register is expected today. You can still take one if school is open.
        </AlertBanner>
      )}
      {!sectionId ? (
        <Empty title="No classes to take" body="You'll see your classes here once a school administrator assigns you as their class teacher." />
      ) : register.isLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading register">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : register.error ? (
        <ErrorState error={register.error} onRetry={() => void register.refetch()} />
      ) : rows.length === 0 ? (
        <Empty title="No students in this class" body="Students appear here once they're enrolled in this section." />
      ) : (
        // overflow-clip, not hidden: hidden would stop the submit bar from sticking to the bottom of the screen
        <div className="overflow-clip rounded-lg border border-border bg-surface shadow-2xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-sm font-medium text-foreground">
                {section ? `${section.grade.name} – ${section.name}` : register.data?.section.name} · {formatDate(`${date}T00:00:00`, "EEE d MMM")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {closedReason && !submitted
                  ? closedReason
                  : !canTake && !submitted
                  ? "Only this section's class teacher takes its register. You can see it here."
                  : submitted
                  ? `Submitted ${register.data?.submittedAt ? formatDate(register.data.submittedAt, "HH:mm") : ""}. Changes now need a reason.`
                  : register.data?.status === "DRAFT"
                    ? "Draft saved. Not yet submitted."
                    : "Everyone starts as present. Mark the exceptions."}
              </p>
            </div>
            <Badge variant={submitted ? "success" : register.data?.status === "DRAFT" ? "warning" : "neutral"} className="gap-1">
              {submitted && <Lock className="h-3 w-3" aria-hidden />}
              {submitted ? "Submitted" : register.data?.status === "DRAFT" ? "Draft" : "Not taken"}
            </Badge>
            <ul className="ml-auto flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Totals" aria-live="polite">
              {ORDER.filter((s) => counts[s] > 0 || s === "PRESENT" || s === "ABSENT").map((s) => (
                <li key={s} className="tabular-nums">
                  <span className={cn("font-medium", STATUS[s].text)}>{formatNumber(counts[s])}</span> <span className="text-secondary">{STATUS[s].label.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </div>

          {!readOnly && (
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-2 text-xs text-secondary">
              <button type="button" onClick={() => setShowKeys((v) => !v)} className="hidden items-center gap-1.5 rounded hover:text-foreground md:inline-flex" aria-expanded={showKeys}>
                <Keyboard className="h-3.5 w-3.5" aria-hidden />
                Keyboard shortcuts
              </button>
              {dirty && (
                <button type="button" onClick={() => setDraft({})} className="ml-auto inline-flex items-center gap-1.5 rounded hover:text-foreground">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Undo unsaved marks
                </button>
              )}
            </div>
          )}
          {showKeys && !readOnly && (
            <p className="border-b border-border px-4 py-2 text-xs text-secondary animate-fade-in">
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> move between students · <Kbd>P</Kbd> present · <Kbd>A</Kbd> absent · <Kbd>L</Kbd> late · <Kbd>H</Kbd> half day · <Kbd>E</Kbd> excused. Setting a status moves to the next student.
            </p>
          )}

          {readOnly && !submitted && register.data?.status === "NOT_TAKEN" ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No register has been taken for this day.</p>
          ) : (
          <ol ref={listRef} onKeyDown={onKeyDown} className="divide-y divide-border" aria-label="Students">
            {rows.map((r) => {
              const name = `${r.firstName} ${r.lastName}`;
              const away = r.entry.status !== "PRESENT";
              const editable = !readOnly && r.enrolled;
              return (
                <li key={r.id} data-row className={cn("px-4 py-3 transition-colors duration-100", r.entry.status === "ABSENT" && editable && "bg-danger-soft/40")}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{r.rollNumber ?? "—"}</span>
                      {!editable ? (
                        <span className="truncate text-sm font-medium text-foreground">
                          {name}
                          {!r.enrolled && <span className="ml-2 text-xs font-normal text-muted-foreground">(left the class)</span>}
                        </span>
                      ) : (
                        // Tapping the name is the fastest path on a phone: present <-> absent.
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => mark(r, { status: r.entry.status === "ABSENT" ? "PRESENT" : "ABSENT" })}
                          className="min-w-0 truncate text-left text-sm font-medium text-foreground"
                          aria-label={`${name}: mark ${r.entry.status === "ABSENT" ? "present" : "absent"}`}
                        >
                          {name}
                        </button>
                      )}
                    </div>

                    {readOnly ? (
                      <div className="flex items-center gap-2 pl-11 sm:pl-0">
                        <RegisterCell status={r.entry.status} />
                        <span className={cn("text-sm", STATUS[r.entry.status].text)}>{STATUS[r.entry.status].label}</span>
                        {r.entry.remark && <span className="truncate text-xs text-secondary">· {r.entry.remark}</span>}
                        {submitted && canTake && can("attendance.update") && (
                          <Button variant="ghost" size="icon-sm" onClick={() => setCorrecting(r)} aria-label={`Correct ${name}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ) : !r.enrolled ? (
                      <span className="pl-11 text-xs text-muted-foreground sm:pl-0">Not part of this register</span>
                    ) : (
                      <StatusPicker name={name} value={r.entry.status} onChange={(status) => mark(r, { status })} />
                    )}
                  </div>
                  {editable && away && (
                    <div className="mt-2 pl-11">
                      <Input
                        value={r.entry.remark}
                        onChange={(e) => mark(r, { remark: e.target.value })}
                        placeholder="Reason, if known (e.g. sick, family function)"
                        className="h-8 max-w-md text-xs"
                        aria-label={`Remark for ${name}`}
                        maxLength={200}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          )}

          {!readOnly && can("attendance.create") && (
            <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-end">
              {dirty && <p className="text-xs text-warning sm:mr-auto">Unsaved changes, kept on this device until you save.</p>}
              <Button variant="outline" onClick={() => save.mutate(false)} loading={save.isPending && save.variables === false}>
                Save draft
              </Button>
              <Button onClick={() => setConfirm(true)}>
                <ClipboardCheck className="h-4 w-4" aria-hidden />
                Submit register
              </Button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Submit this register?"
        description={
          <>
            {formatNumber(counts.PRESENT + counts.LATE + counts.HALF_DAY)} in school, {formatNumber(counts.ABSENT)} absent
            {counts.EXCUSED > 0 && `, ${formatNumber(counts.EXCUSED)} excused`}.{" "}
            {counts.ABSENT > 0 && `Families of the ${formatNumber(counts.ABSENT)} absent ${counts.ABSENT === 1 ? "student are" : "students are"} told right away. `}
            After submitting, changes need a reason and are recorded in the audit log.
          </>
        }
        confirmLabel="Submit register"
        variant="primary"
        loading={save.isPending && save.variables === true}
        onConfirm={() => save.mutate(true)}
      />
      {correcting && (
        <CorrectDialog
          sectionId={sectionId}
          date={date}
          student={correcting}
          onClose={() => setCorrecting(null)}
          onDone={() => {
            void qc.invalidateQueries({ queryKey: key });
            void qc.invalidateQueries({ queryKey: ["attendance-absentees", schoolId] });
          }}
        />
      )}
    </div>
  );
}

/** A radio group: ←/→ move and select (standard radio behaviour); only the checked option is in the tab order. */
function StatusPicker({ name, value, onChange }: { name: string; value: AttendanceStatus; onChange: (s: AttendanceStatus) => void }) {
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(value) + (e.key === "ArrowRight" ? 1 : ORDER.length - 1)) % ORDER.length]!;
    onChange(next);
    requestAnimationFrame(() => (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[tabindex="0"]')?.focus());
  };
  return (
    <div role="radiogroup" aria-label={`Attendance for ${name}`} onKeyDown={onKeyDown} className="inline-flex shrink-0 gap-1 self-start pl-11 sm:pl-0">
      {ORDER.map((s) => {
        const checked = value === s;
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={STATUS[s].label}
            title={`${STATUS[s].label} (${STATUS[s].short})`}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(s)}
            className={cn(
              "h-9 w-9 rounded-md text-sm font-medium transition-colors duration-100 sm:h-8 sm:w-8 sm:text-xs",
              checked ? STATUS[s].active : "border border-border text-secondary hover:bg-muted"
            )}
          >
            {STATUS[s].short}
          </button>
        );
      })}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-2xs text-foreground">{children}</kbd>;
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <ClipboardCheck className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-secondary">{body}</p>
    </div>
  );
}

