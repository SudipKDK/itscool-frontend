"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Keyboard, Lock, RotateCcw, Save } from "lucide-react";
import { examsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { bandFor, parseMark, percentOf } from "@/lib/grading";
import { formatNumber, formatRate } from "@/lib/format";
import type { MarkSheet } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorState, Input, StatCard } from "@/components/ui";
import { useStoredState } from "@/components/data-table/SavedViews";

type Cell = { mark: string; remark: string };
type Row = MarkSheet["students"][number];

const savedCell = (st: Row): Cell => ({ mark: st.entered ? (st.marks === null ? "AB" : String(st.marks)) : "", remark: st.remark ?? "" });

export function MarksEntry() {
  const { id: examId, subjectId } = useParams<{ id: string; subjectId: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const key = ["exam-marks", schoolId, examId, subjectId];
  const sheet = useQuery({ queryKey: key, queryFn: () => examsApi.getMarks(examId, subjectId) });
  const scale = useQuery({ queryKey: ["grading-scale", schoolId], queryFn: () => examsApi.getScale() });

  // Only changed cells are kept, in this browser, until saved: a refresh or dropped connection loses nothing.
  const [draft, setDraft] = useStoredState<Record<string, Cell>>(`itscool.marks.${schoolId}.${examId}.${subjectId}`, {});
  const tableRef = useRef<HTMLTableElement>(null);

  const data = sheet.data;
  const max = data?.subject.maxMarks ?? 100;
  const pass = data?.subject.passMarks ?? 0;
  const published = !!data?.exam.publishedAt;
  const locked = published || !can("grade.update");

  const rows = useMemo(
    () =>
      [...(data?.students ?? [])]
        .sort((a, b) => (a.rollNumber ?? "￿").localeCompare(b.rollNumber ?? "￿", undefined, { numeric: true }) || a.name.localeCompare(b.name))
        .map((st) => {
          const cell = draft[st.id] ?? savedCell(st);
          const parsed = parseMark(cell.mark, max);
          // The API can't un-enter a mark, so a saved mark can only be changed, not blanked.
          const error = parsed.error ?? (st.entered && parsed.value === undefined ? "A saved mark can't be cleared: enter a mark or AB" : undefined);
          return { st, cell, value: parsed.value, error, changed: !!draft[st.id] };
        }),
    [data, draft, max]
  );
  const editable = rows.filter((r) => r.st.enrolled);
  const changed = rows.filter((r) => r.changed);
  const invalid = rows.filter((r) => r.error);
  const dirty = !locked && changed.length > 0;

  const stats = useMemo(() => {
    const marks = rows.map((r) => r.value).filter((v): v is number => typeof v === "number");
    const absent = rows.filter((r) => r.value === null).length;
    return {
      entered: marks.length + absent,
      absent,
      average: marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length : null,
      belowPass: marks.filter((m) => m < pass).length + absent,
    };
  }, [rows, pass]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setCell = (st: Row, patch: Partial<Cell>) => {
    const next = { ...(draft[st.id] ?? savedCell(st)), ...patch };
    const saved = savedCell(st);
    // A cell edited back to its saved value is no longer a change.
    const rest = Object.fromEntries(Object.entries(draft).filter(([id]) => id !== st.id));
    setDraft(next.mark === saved.mark && next.remark === saved.remark ? rest : { ...draft, [st.id]: next });
  };

  const save = useMutation({
    mutationFn: () =>
      examsApi.saveMarks(
        examId,
        subjectId,
        changed.filter((r) => r.value !== undefined).map((r) => ({ studentId: r.st.id, marks: r.value as number | null, remark: r.cell.remark.trim() || null }))
      ),
    onSuccess: () => {
      toast.success(`${formatNumber(changed.length)} ${changed.length === 1 ? "mark" : "marks"} saved`);
      setDraft({});
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["exam", schoolId, examId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const canSave = dirty && invalid.length === 0 && !save.isPending;

  // Ctrl/⌘+S saves, as in any spreadsheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (canSave) save.mutate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canSave, save]);

  const focusCell = (row: number, col: number) => {
    const el = tableRef.current?.querySelector<HTMLInputElement>(`input[data-row="${row}"][data-col="${col}"]`);
    el?.focus();
    el?.select();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, i: number, col: number, st: Row) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      focusCell(e.shiftKey && e.key === "Enter" ? i - 1 : i + 1, col);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusCell(i - 1, col);
    } else if (e.key === "Escape") {
      setCell(st, savedCell(st));
    }
  };

  /** Pasting a column copied from a spreadsheet fills down from this cell. */
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>, i: number) => {
    const lines = e.clipboardData.getData("text").replace(/\r/g, "").split("\n").filter((l, k, all) => l !== "" || k < all.length - 1);
    if (lines.length < 2) return;
    e.preventDefault();
    const next = { ...draft };
    let n = 0;
    for (let k = 0; k < lines.length && i + k < rows.length; k++) {
      const r = rows[i + k]!;
      if (!r.st.enrolled) continue;
      next[r.st.id] = { ...(draft[r.st.id] ?? savedCell(r.st)), mark: lines[k]!.split("\t")[0]!.trim() };
      n++;
    }
    setDraft(next);
    toast.success(`Pasted ${formatNumber(n)} marks. Check them, then save.`);
  };

  if (sheet.isLoading) return <div className="h-96 animate-pulse rounded-md bg-muted" aria-busy="true" aria-label="Loading mark sheet" />;
  if (sheet.error || !data) return <ErrorState error={sheet.error ?? "Mark sheet not found"} onRetry={() => void sheet.refetch()} />;

  const cs = data.subject.classSubject;
  const bands = scale.data ?? [];

  return (
    <div className="space-y-6">
      <Link href={`/exams/${examId}`} className="inline-flex items-center gap-1.5 rounded-md text-sm text-secondary hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {data.exam.name}
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">
            {cs.subject.name} · {cs.section.grade.name} – {cs.section.name}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Out of {formatNumber(max)}, pass mark {formatNumber(pass)}
            {cs.teacher && ` · ${cs.teacher.user.email}`}
          </p>
        </div>
        {locked && (
          <Badge variant={published ? "success" : "neutral"} className="gap-1 self-start sm:self-auto">
            <Lock className="h-3 w-3" aria-hidden />
            {published ? "Published, marks are locked" : "Read only"}
          </Badge>
        )}
      </header>

      <section aria-label="This paper so far" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Entered" value={`${formatNumber(stats.entered)} / ${formatNumber(editable.length)}`} hint={stats.absent ? `${stats.absent} absent` : "Including absences"} />
        <StatCard label="Class average" value={stats.average === null ? "—" : `${stats.average.toFixed(1)}`} hint={stats.average === null ? undefined : max === 100 ? "out of 100" : `${formatRate(percentOf(stats.average, max))} of ${formatNumber(max)}`} />
        <StatCard label="Below pass mark" value={formatNumber(stats.belowPass)} hint="Absent counts as not passing" tone={stats.belowPass ? "warning" : "default"} />
        <StatCard label="Still to enter" value={formatNumber(editable.length - stats.entered)} tone={editable.length - stats.entered ? "default" : "success"} hint={editable.length === stats.entered ? "Paper complete" : "Needed before publishing"} />
      </section>

      <div className="overflow-clip rounded-lg border border-border bg-surface shadow-2xs">
        {!locked && (
          <p className="flex items-start gap-2 border-b border-border bg-muted/50 px-4 py-2 text-xs text-secondary">
            <Keyboard className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="sm:hidden">Type a mark, or tap <b className="font-medium">AB</b> for a student who was absent.</span>
            <span className="hidden sm:inline">
              Type a mark or <b className="font-medium">AB</b> for absent. <b className="font-medium">Enter</b> or ↓ goes down, ↑ goes up, <b className="font-medium">Esc</b> undoes a cell,{" "}
              <b className="font-medium">Ctrl+S</b> saves. Paste a column from Excel to fill down.
            </span>
          </p>
        )}
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-secondary">No students are enrolled in this class yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table ref={tableRef} className="w-full text-left text-sm">
              <caption className="sr-only">
                {cs.subject.name} marks for {cs.section.grade.name} – {cs.section.name}, out of {max}
              </caption>
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="hidden h-10 w-14 px-4 text-right font-medium sm:table-cell">Roll</th>
                  <th scope="col" className="h-10 px-4 font-medium">Student</th>
                  <th scope="col" className="h-10 w-28 px-2 font-medium">Marks /{formatNumber(max)}</th>
                  <th scope="col" className="hidden h-10 w-32 px-4 font-medium sm:table-cell">Result</th>
                  <th scope="col" className="hidden h-10 px-4 font-medium md:table-cell">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r, i) => {
                  const pct = typeof r.value === "number" ? percentOf(r.value, max) : null;
                  const band = bandFor(pct, bands);
                  const cellLocked = locked || !r.st.enrolled;
                  const errorId = `mark-error-${r.st.id}`;
                  return (
                    <tr key={r.st.id} className={cn(r.changed && "bg-primary-soft/40", r.error && "bg-danger-soft/50")}>
                      <td className="hidden px-4 text-right text-xs tabular-nums text-muted-foreground sm:table-cell">{r.st.rollNumber ?? "—"}</td>
                      <td className="px-4 py-2">
                        <span className="font-medium text-foreground">{r.st.name}</span>
                        {!r.st.enrolled && <span className="ml-2 text-xs text-muted-foreground">(left the class)</span>}
                        {r.error && (
                          <span id={errorId} className="block text-xs text-danger">
                            {r.error}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex items-center">
                        {cellLocked ? (
                          <span className={cn("block px-2 tabular-nums", r.value === null ? "text-danger" : typeof r.value === "number" && r.value < pass ? "text-warning" : "text-foreground")}>
                            {r.cell.mark || "—"}
                          </span>
                        ) : (
                          <Input
                            data-row={i}
                            data-col={0}
                            value={r.cell.mark}
                            onChange={(e) => setCell(r.st, { mark: e.target.value })}
                            onKeyDown={(e) => onKeyDown(e, i, 0, r.st)}
                            onPaste={(e) => onPaste(e, i)}
                            onFocus={(e) => e.target.select()}
                            inputMode="decimal"
                            autoComplete="off"
                            aria-label={`${r.st.name}, marks out of ${max}`}
                            aria-invalid={!!r.error || undefined}
                            aria-describedby={r.error ? errorId : undefined}
                            className={cn("h-9 w-24 text-right font-medium tabular-nums", r.value === null && "uppercase text-danger", typeof r.value === "number" && r.value < pass && "text-warning")}
                          />
                        )}
                        {/* A phone's number keypad has no letters, so absent gets its own button there. */}
                        {!cellLocked && (
                          <button
                            type="button"
                            onClick={() => setCell(r.st, { mark: r.value === null ? "" : "AB" })}
                            aria-pressed={r.value === null}
                            aria-label={`${r.st.name}: ${r.value === null ? "not absent" : "mark absent"}`}
                            className={cn(
                              "ml-2 inline-flex h-9 min-w-11 items-center justify-center rounded-md border px-2 text-xs font-medium sm:hidden",
                              r.value === null ? "border-danger bg-danger-soft text-danger" : "border-border text-secondary"
                            )}
                          >
                            AB
                          </button>
                        )}
                        </div>
                      </td>
                      <td className="hidden px-4 text-sm sm:table-cell">
                        {r.value === null ? (
                          <span className="text-danger">Absent</span>
                        ) : pct !== null ? (
                          <span className={cn("tabular-nums", r.value! < pass ? "text-warning" : "text-secondary")}>
                            {formatRate(pct)}
                            {band && <span className="ml-1.5 font-medium text-foreground">{band.label}</span>}
                            {r.value! < pass && <span className="sr-only"> (below pass mark)</span>}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="hidden px-4 py-1.5 md:table-cell">
                        {cellLocked ? (
                          <span className="text-xs text-secondary">{r.cell.remark || ""}</span>
                        ) : (
                          <Input
                            data-row={i}
                            data-col={1}
                            value={r.cell.remark}
                            onChange={(e) => setCell(r.st, { remark: e.target.value })}
                            onKeyDown={(e) => onKeyDown(e, i, 1, r.st)}
                            placeholder="Optional"
                            maxLength={200}
                            aria-label={`Remark for ${r.st.name}`}
                            className="h-9 text-xs"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!locked && (
          <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center">
            <p className={cn("text-xs sm:mr-auto", invalid.length ? "text-danger" : dirty ? "text-warning" : "text-muted-foreground")} aria-live="polite">
              {invalid.length
                ? `${invalid.length} ${invalid.length === 1 ? "cell needs" : "cells need"} fixing before you can save`
                : dirty
                  ? `${changed.length} unsaved ${changed.length === 1 ? "change" : "changes"}, kept on this device until you save`
                  : "All changes saved"}
            </p>
            {invalid.length > 0 && (
              <Button variant="outline" onClick={() => focusCell(rows.indexOf(invalid[0]!), 0)}>
                Go to first problem
              </Button>
            )}
            {dirty && (
              <Button variant="ghost" onClick={() => setDraft({})}>
                <RotateCcw className="h-4 w-4" aria-hidden />
                Discard
              </Button>
            )}
            <Button onClick={() => save.mutate()} disabled={!canSave} loading={save.isPending}>
              <Save className="h-4 w-4" aria-hidden />
              Save marks
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
