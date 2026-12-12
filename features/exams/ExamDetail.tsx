"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Download, FileCheck2, FileText, Plus, Printer, Send, Trash2 } from "lucide-react";
import { academicApi, examsApi, studentsApi, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDate } from "@/lib/dates";
import { formatNumber, formatRate } from "@/lib/format";
import { CONDUCT_GRADES, type ExamDetail as Exam, type ExamSubject, type Section, type SectionResults } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn } from "@/lib/utils";
import {
  AlertBanner,
  Badge,
  ConfirmDialog,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  StatusPage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";
import { ReportCard } from "./ReportCard";

const URL_DEFAULTS = { tab: "papers", section: "", student: "" };

type Paper = ExamSubject & { expected: number };
type Group = { id: string; label: string; level: number; papers: Paper[] };

export function ExamDetail() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can, me } = useAuth();
  const qc = useQueryClient();
  const [url, setUrl] = useUrlState(URL_DEFAULTS);
  const [adding, setAdding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [removing, setRemoving] = useState<Paper | null>(null);

  const exam = useQuery({ queryKey: ["exam", schoolId, id], queryFn: () => examsApi.get(id) });
  const yearId = exam.data?.academicYearId;
  const sections = useQuery({
    queryKey: ["sections", schoolId, yearId],
    enabled: !!yearId && can("classroom.list"),
    queryFn: () => academicApi.listSections({ academicYearId: yearId }),
  });

  // Papers grouped by class, each with how many marks it still needs (class size from the section list).
  const groups = useMemo<Group[]>(() => {
    const size = new Map((sections.data ?? []).map((s) => [s.id, s._count.enrollments]));
    const byId = new Map<string, Group>();
    for (const sub of exam.data?.subjects ?? []) {
      const sec = sub.classSubject.section;
      const g = byId.get(sec.id) ?? { id: sec.id, label: `${sec.grade.name} – ${sec.name}`, level: sec.grade.level, papers: [] };
      g.papers.push({ ...sub, expected: size.get(sec.id) ?? sub._count.marks });
      byId.set(sec.id, g);
    }
    return [...byId.values()].sort((a, b) => a.level - b.level || a.label.localeCompare(b.label));
  }, [exam.data, sections.data]);

  const papers = groups.flatMap((g) => g.papers);
  const incomplete = papers.filter((p) => p._count.marks < p.expected);
  const entered = papers.reduce((a, p) => a + Math.min(p._count.marks, p.expected), 0);
  const expected = papers.reduce((a, p) => a + p.expected, 0);

  const publish = useMutation({
    mutationFn: () => examsApi.publish(id),
    onSuccess: () => {
      toast.success("Results published. Families can now see their report cards.");
      setPublishing(false);
      void qc.invalidateQueries({ queryKey: ["exam", schoolId, id] });
      void qc.invalidateQueries({ queryKey: ["exams", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const removePaper = useMutation({
    mutationFn: (paperId: string) => examsApi.removeSubject(id, paperId),
    onSuccess: () => {
      toast.success("Paper removed");
      setRemoving(null);
      void qc.invalidateQueries({ queryKey: ["exam", schoolId, id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (exam.isLoading) return <div className="h-96 animate-pulse rounded-md bg-muted" aria-busy="true" aria-label="Loading exam" />;
  if (exam.error instanceof ApiError && exam.error.status === 404) {
    return (
      <StatusPage
        code="404"
        icon={<FileCheck2 className="h-6 w-6" />}
        title="Exam not found"
        description="It may have been deleted while it was still a draft."
        actions={
          <Button asChild variant="outline">
            <Link href="/exams">Back to exams</Link>
          </Button>
        }
      />
    );
  }
  if (exam.error || !exam.data) return <ErrorState error={exam.error ?? "Could not load this exam"} onRetry={() => void exam.refetch()} />;

  const ex = exam.data;
  const published = !!ex.publishedAt;
  const admin = can("grade.publish");
  const sectionId = groups.some((g) => g.id === url.section) ? url.section : groups[0]?.id ?? "";

  return (
    <div className="space-y-6">
      <Link href="/exams" className="inline-flex items-center gap-1.5 rounded-md text-sm text-secondary hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Exams
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-medium text-foreground">{ex.name}</h1>
            <Badge variant={published ? "success" : "warning"}>{published ? "Published" : "Marks open"}</Badge>
          </div>
          <p className="mt-1 text-sm text-secondary">
            {ex.academicYear.name}
            {ex.term && ` · ${ex.term.name}`}
            {published && ` · published ${formatDate(ex.publishedAt, "d MMM yyyy")}`}
          </p>
        </div>
        {admin && !published && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              Add classes
            </Button>
            <Button onClick={() => setPublishing(true)} disabled={papers.length === 0}>
              <Send className="h-4 w-4" aria-hidden />
              Publish results
            </Button>
          </div>
        )}
      </header>

      {papers.length > 0 && !published && (
        <div className="rounded-lg border border-border bg-surface p-4 shadow-2xs">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <p className="font-medium text-foreground">
              {incomplete.length === 0 ? "Every paper is complete" : `${formatNumber(papers.length - incomplete.length)} of ${formatNumber(papers.length)} papers complete`}
            </p>
            <p className="tabular-nums text-secondary">
              {formatNumber(entered)} of {formatNumber(expected)} marks entered
            </p>
          </div>
          <Progress value={entered} max={expected} className="mt-3" label="Marks entered across all papers" />
        </div>
      )}

      <Tabs value={url.tab} onValueChange={(v) => setUrl({ tab: v })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-max flex-nowrap">
            <TabsTrigger value="papers">Papers ({papers.length})</TabsTrigger>
            <TabsTrigger value="results" disabled={!groups.length}>
              Results
            </TabsTrigger>
            <TabsTrigger value="remarks" disabled={!groups.length}>
              Remarks
            </TabsTrigger>
            <TabsTrigger value="cards" disabled={!groups.length}>
              Report cards
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="papers" className="space-y-4">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-14 text-center">
              <FileCheck2 className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium text-foreground">No classes are sitting this exam yet</p>
              <p className="mt-1 max-w-sm text-sm text-secondary">Add classes and every subject they study becomes a paper, ready for marks.</p>
              {admin && !published && (
                <Button className="mt-4" onClick={() => setAdding(true)}>
                  <Plus className="h-4 w-4" aria-hidden />
                  Add classes
                </Button>
              )}
            </div>
          ) : (
            groups.map((g) => (
              <Panel key={g.id} title={g.label} description={`${g.papers.length} ${g.papers.length === 1 ? "paper" : "papers"} · ${formatNumber(g.papers[0]?.expected ?? 0)} students`}>
                <ul className="divide-y divide-border">
                  {g.papers.map((p) => {
                    const mine = p.classSubject.teacher?.user.id === me?.id;
                    const canMark = admin || (can("grade.update") && mine);
                    const done = p._count.marks >= p.expected;
                    return (
                      <li key={p.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">
                            {p.classSubject.subject.name}
                            {mine && <span className="ml-2 text-xs font-normal text-primary">Your paper</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            Out of {formatNumber(p.maxMarks)}, pass {formatNumber(p.passMarks)} · {p.classSubject.teacher?.user.email ?? "No teacher assigned"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 sm:w-56">
                          <Progress value={p._count.marks} max={p.expected} className="flex-1" label={`${p.classSubject.subject.name} marks entered`} tone={done ? "success" : "primary"} />
                          <span className="w-14 text-right text-xs tabular-nums text-secondary">
                            {formatNumber(p._count.marks)}/{formatNumber(p.expected)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {canMark ? (
                            <Button asChild size="sm" variant={published || done ? "outline" : "primary"}>
                              <Link href={`/exams/${ex.id}/marks/${p.id}`}>{published ? "View marks" : done ? "Review marks" : "Enter marks"}</Link>
                            </Button>
                          ) : (
                            done && <Badge variant="success">Complete</Badge>
                          )}
                          {admin && !published && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-danger hover:bg-danger-soft"
                              aria-label={`Remove ${p.classSubject.subject.name} for ${g.label}`}
                              onClick={() => (p._count.marks > 0 ? setRemoving(p) : removePaper.mutate(p.id))}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            ))
          )}
        </TabsContent>

        <TabsContent value="results">
          {sectionId && <ResultsSheet exam={ex} groups={groups} sectionId={sectionId} onSection={(s) => setUrl({ section: s })} />}
        </TabsContent>
        <TabsContent value="remarks">
          {sectionId && <RemarksSheet exam={ex} groups={groups} sectionId={sectionId} onSection={(s) => setUrl({ section: s })} />}
        </TabsContent>
        <TabsContent value="cards">
          {sectionId && <ReportCards exam={ex} groups={groups} sectionId={sectionId} studentId={url.student} onChange={(p) => setUrl(p)} />}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.classSubject.subject.name ?? ""} for ${removing ? `${removing.classSubject.section.grade.name} – ${removing.classSubject.section.name}` : ""}?`}
        description={`The ${formatNumber(removing?._count.marks ?? 0)} marks already entered for this paper will be deleted too.`}
        confirmLabel="Remove paper and marks"
        loading={removePaper.isPending}
        onConfirm={() => removing && removePaper.mutate(removing.id)}
      />

      {adding && <AddClassesDialog examId={ex.id} sections={(sections.data ?? []).filter((s) => !groups.some((g) => g.id === s.id))} onClose={() => setAdding(false)} />}

      <Dialog open={publishing} onOpenChange={(o) => !publish.isPending && setPublishing(o)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Publish {ex.name}?</DialogTitle>
            <DialogDescription>Publishing locks every mark and sends each family their child&apos;s report card. It can&apos;t be undone.</DialogDescription>
          </DialogHeader>
          {incomplete.length > 0 ? (
            <AlertBanner tone="warning" title={`${incomplete.length} ${incomplete.length === 1 ? "paper is" : "papers are"} missing marks`}>
              <ul className="mt-1 space-y-0.5">
                {incomplete.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    {p.classSubject.section.grade.name} – {p.classSubject.section.name}, {p.classSubject.subject.name}: {formatNumber(p.expected - p._count.marks)} to go
                  </li>
                ))}
                {incomplete.length > 6 && <li>and {incomplete.length - 6} more</li>}
              </ul>
              <p className="mt-2">Every student needs a mark or AB in every paper first.</p>
            </AlertBanner>
          ) : (
            <AlertBanner tone="success" title="Every paper is complete">
              {formatNumber(expected)} marks across {formatNumber(papers.length)} papers are ready.
            </AlertBanner>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishing(false)} disabled={publish.isPending}>
              Cancel
            </Button>
            <Button onClick={() => publish.mutate()} loading={publish.isPending} disabled={incomplete.length > 0}>
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Publish and notify families
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Progress({ value, max, label, className, tone = "primary" }: { value: number; max: number; label: string; className?: string; tone?: "primary" | "success" }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className={cn("h-full rounded-full transition-[width] duration-250", tone === "success" ? "bg-success" : "bg-primary")} style={{ width: `${pct}%` }} />
    </div>
  );
}

function SectionPicker({ groups, sectionId, onSection }: { groups: Group[]; sectionId: string; onSection: (id: string) => void }) {
  return (
    <label className="block space-y-1 sm:w-56">
      <span className="block text-xs font-medium text-foreground">Class</span>
      <NativeSelect value={sectionId} onChange={(e) => onSection(e.target.value)} options={groups.map((g) => ({ value: g.id, label: g.label }))} />
    </label>
  );
}

function useResults(examId: string, sectionId: string) {
  const { schoolId } = useAuth();
  const results = useQuery({ queryKey: ["exam-results", schoolId, examId, sectionId], queryFn: () => examsApi.results(examId, sectionId) });
  const scale = useQuery({ queryKey: ["grading-scale", schoolId], queryFn: () => examsApi.getScale() });
  return { results, bands: scale.data ?? [] };
}

/** Prints only what's inside, then removes itself. */
function usePrint() {
  const [printing, setPrinting] = useState<string | null>(null);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener("afterprint", done, { once: true });
    requestAnimationFrame(() => window.print());
    return () => window.removeEventListener("afterprint", done);
  }, [printing]);
  return [printing, setPrinting] as const;
}

function ResultsSheet({ exam, groups, sectionId, onSection }: { exam: Exam; groups: Group[]; sectionId: string; onSection: (id: string) => void }) {
  const { results } = useResults(exam.id, sectionId);
  const [printing, setPrinting] = usePrint();
  const data = results.data;
  const label = groups.find((g) => g.id === sectionId)?.label ?? "";

  const exportCsv = (d: SectionResults) =>
    downloadCsv(
      `${exam.name}-${label}-results.csv`.replace(/\s+/g, "-"),
      toCsv(d.students, [
        { header: "Rank", value: (s) => s.rank ?? "" },
        { header: "Student", value: (s) => s.student.name },
        ...d.subjects.map((sub) => ({
          header: `${sub.name} (/${sub.maxMarks})`,
          value: (s: SectionResults["students"][number]) => {
            const m = s.subjects.find((x) => x.examSubjectId === sub.id);
            return !m?.entered ? "" : m.marks === null ? "AB" : m.marks;
          },
        })),
        { header: "Total", value: (s) => s.total },
        { header: "Out of", value: (s) => s.max },
        { header: "Percent", value: (s) => s.percent ?? "" },
        { header: "Grade", value: (s) => s.band ?? "" },
        { header: "Result", value: (s) => (s.passed === null ? "Incomplete" : s.passed ? "Pass" : "Not passed") },
      ])
    );

  const sheet = (d: SectionResults) => (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">
        {exam.name} results for {label}
      </caption>
      <thead className="bg-muted text-xs text-muted-foreground print:bg-transparent">
        <tr>
          <th scope="col" className="h-10 w-12 px-3 text-right font-medium">Rank</th>
          <th scope="col" className="h-10 px-3 font-medium">Student</th>
          {d.subjects.map((s) => (
            <th key={s.id} scope="col" className="h-10 px-3 text-right font-medium whitespace-nowrap">
              {s.name} <span className="font-normal">/{s.maxMarks}</span>
            </th>
          ))}
          <th scope="col" className="h-10 px-3 text-right font-medium">Total</th>
          <th scope="col" className="h-10 px-3 text-right font-medium">%</th>
          <th scope="col" className="h-10 px-3 font-medium">Grade</th>
          <th scope="col" className="h-10 px-3 font-medium">Result</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {d.students.map((st) => (
          <tr key={st.student.id} className="hover:bg-muted/50">
            <td className="px-3 py-2 text-right font-medium tabular-nums">{st.rank ?? "—"}</td>
            <th scope="row" className="px-3 py-2 text-left font-medium whitespace-nowrap">
              <Link href={`/students/${st.student.id}?tab=results`} className="hover:text-primary">
                {st.student.name}
              </Link>
            </th>
            {st.subjects.map((sc) => (
              <td key={sc.examSubjectId} className={cn("px-3 py-2 text-right tabular-nums", sc.passed === false && "font-medium text-danger")}>
                {!sc.entered ? <span className="text-muted-foreground">—</span> : sc.marks === null ? "AB" : formatNumber(sc.marks)}
              </td>
            ))}
            <td className="px-3 py-2 text-right tabular-nums">
              {formatNumber(st.total)}
              <span className="text-muted-foreground">/{formatNumber(st.max)}</span>
            </td>
            <td className="px-3 py-2 text-right tabular-nums">{formatRate(st.percent)}</td>
            <td className="px-3 py-2 font-medium">{st.band ?? "—"}</td>
            <td className="px-3 py-2">
              {st.passed === null ? <Badge variant="warning">Incomplete</Badge> : <Badge variant={st.passed ? "success" : "danger"}>{st.passed ? "Pass" : "Not passed"}</Badge>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionPicker groups={groups} sectionId={sectionId} onSection={onSection} />
        {data && data.students.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportCsv(data)}>
              <Download className="h-4 w-4" aria-hidden />
              CSV
            </Button>
            <Button variant="outline" onClick={() => setPrinting("sheet")}>
              <Printer className="h-4 w-4" aria-hidden />
              Print
            </Button>
          </div>
        )}
      </div>
      {results.isLoading ? (
        <div className="h-64 animate-pulse rounded-md bg-muted" />
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : !data?.students.length ? (
        <p className="rounded-lg border border-dashed border-border px-6 py-12 text-center text-sm text-secondary">No students in this class.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-2xs">{sheet(data)}</div>
      )}
      {printing && data && (
        <div className="print-area hidden print:block">
          <h1 className="mb-3 text-lg font-medium">
            {exam.name} · {label} · {exam.academicYear.name}
          </h1>
          {sheet(data)}
        </div>
      )}
    </div>
  );
}

/** The class teacher's remark and conduct grade for each student; printed on the report card. Locked once published. */
function RemarksSheet({ exam, groups, sectionId, onSection }: { exam: Exam; groups: Group[]; sectionId: string; onSection: (id: string) => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const remarks = useQuery({ queryKey: ["exam-remarks", schoolId, exam.id, sectionId], queryFn: () => examsApi.remarks(exam.id, sectionId) });
  // Edits on top of what's saved, per student; cleared when saved.
  const [edits, setEdits] = useState<Record<string, { remark: string | null; conduct: string | null }>>({});
  const rows = (remarks.data?.students ?? []).map((s) => ({ ...s, ...edits[s.id] }));
  const dirty = Object.keys(edits).length;
  const canEdit = remarks.data?.canEdit ?? false;
  const edit = (id: string, patch: Partial<{ remark: string | null; conduct: string | null }>) =>
    setEdits((e) => {
      const base = rows.find((r) => r.id === id)!;
      return { ...e, [id]: { remark: base.remark, conduct: base.conduct, ...patch } };
    });
  const save = useMutation({
    mutationFn: () => examsApi.saveRemarks(exam.id, sectionId, Object.entries(edits).map(([studentId, v]) => ({ studentId, remark: v.remark?.trim() || null, conduct: v.conduct || null }))),
    onSuccess: (r) => {
      toast.success(`Saved remarks for ${formatNumber(r.saved)} ${r.saved === 1 ? "student" : "students"}`);
      setEdits({});
      void qc.invalidateQueries({ queryKey: ["exam-remarks", schoolId, exam.id, sectionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionPicker
          groups={groups}
          sectionId={sectionId}
          onSection={(s) => {
            if (dirty && !window.confirm("Discard unsaved remarks?")) return;
            setEdits({});
            onSection(s);
          }}
        />
        {canEdit && (
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty}>
            Save {dirty ? `${formatNumber(dirty)} ${dirty === 1 ? "change" : "changes"}` : "remarks"}
          </Button>
        )}
      </div>
      {remarks.data && !canEdit && (
        <p className="text-sm text-secondary">
          {exam.publishedAt ? "Results are published, so remarks are locked." : "Only this class's class teacher writes its remarks. You can read them."}
        </p>
      )}
      {remarks.isLoading ? (
        <div className="h-64 animate-pulse rounded-md bg-muted" />
      ) : remarks.error ? (
        <ErrorState error={remarks.error} onRetry={() => void remarks.refetch()} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[12rem_11rem_minmax(0,1fr)] sm:items-start">
              <p className="text-sm font-medium text-foreground sm:pt-2">
                {r.rollNumber && <span className="mr-1.5 tabular-nums text-muted-foreground">{r.rollNumber}.</span>}
                {r.name}
              </p>
              {canEdit ? (
                <>
                  <NativeSelect
                    aria-label={`Conduct for ${r.name}`}
                    value={r.conduct ?? ""}
                    onChange={(e) => edit(r.id, { conduct: e.target.value || null })}
                    options={[{ value: "", label: "Conduct…" }, ...CONDUCT_GRADES.map((g) => ({ value: g, label: g }))]}
                  />
                  <Input aria-label={`Remark for ${r.name}`} value={r.remark ?? ""} maxLength={500} placeholder="A sentence for the report card" onChange={(e) => edit(r.id, { remark: e.target.value })} />
                </>
              ) : (
                <>
                  <p className="text-sm text-secondary sm:pt-2">{r.conduct ?? "—"}</p>
                  <p className="text-sm text-foreground sm:pt-2">{r.remark ?? <span className="text-muted-foreground">No remark</span>}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportCards({
  exam,
  groups,
  sectionId,
  studentId,
  onChange,
}: {
  exam: Exam;
  groups: Group[];
  sectionId: string;
  studentId: string;
  onChange: (p: { section?: string; student?: string }) => void;
}) {
  const { currentSchool, schoolId } = useAuth();
  const { results, bands } = useResults(exam.id, sectionId);
  const remarks = useQuery({ queryKey: ["exam-remarks", schoolId, exam.id, sectionId], queryFn: () => examsApi.remarks(exam.id, sectionId) });
  const notes = new Map((remarks.data?.students ?? []).map((s) => [s.id, s]));
  const [printing, setPrinting] = usePrint();
  const [downloading, setDownloading] = useState(false);
  const data = results.data;
  const label = groups.find((g) => g.id === sectionId)?.label ?? "";
  const students = data?.students ?? [];
  const selected = students.find((s) => s.student.id === studentId) ?? students[0];
  const ranked = students.filter((s) => s.rank !== null).length;

  const card = (r: SectionResults["students"][number]) =>
    data && (
      <ReportCard
        school={currentSchool?.name ?? ""}
        examName={exam.name}
        yearName={exam.academicYear.name}
        termName={exam.term?.name ?? null}
        publishedAt={exam.publishedAt}
        sectionLabel={label}
        outOf={ranked}
        subjects={data.subjects}
        result={r}
        bands={bands}
        teacherNote={notes.get(r.student.id)}
      />
    );

  const pdf = async () => {
    if (!selected) return;
    setDownloading(true);
    try {
      await studentsApi.downloadReportCard(selected.student.id, exam.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download the PDF");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionPicker groups={groups} sectionId={sectionId} onSection={(s) => onChange({ section: s, student: "" })} />
        {students.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPrinting("all")}>
              <Printer className="h-4 w-4" aria-hidden />
              Print all {formatNumber(students.length)}
            </Button>
            <Button variant="outline" onClick={() => setPrinting("one")}>
              <Printer className="h-4 w-4" aria-hidden />
              Print this card
            </Button>
            <Button onClick={() => void pdf()} loading={downloading}>
              <FileText className="h-4 w-4" aria-hidden />
              PDF
            </Button>
          </div>
        )}
      </div>

      {results.isLoading ? (
        <div className="h-96 animate-pulse rounded-md bg-muted" />
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : !selected ? (
        <p className="rounded-lg border border-dashed border-border px-6 py-12 text-center text-sm text-secondary">No students in this class.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav aria-label="Students" className="lg:max-h-[70vh] lg:overflow-y-auto">
            <label className="block lg:hidden">
              <span className="sr-only">Student</span>
              <NativeSelect value={selected.student.id} onChange={(e) => onChange({ student: e.target.value })} options={students.map((s) => ({ value: s.student.id, label: s.student.name }))} />
            </label>
            <ul className="hidden space-y-0.5 lg:block">
              {students.map((s) => (
                <li key={s.student.id}>
                  <button
                    type="button"
                    onClick={() => onChange({ student: s.student.id })}
                    aria-current={s === selected ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150",
                      s === selected ? "bg-primary-soft font-medium text-primary" : "text-secondary hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span className="truncate">{s.student.name}</span>
                    <span className="shrink-0 text-xs tabular-nums">{s.rank ? `#${s.rank}` : "—"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0">{card(selected)}</div>
        </div>
      )}

      {printing && data && (
        <div className="print-area hidden print:block">
          {(printing === "all" ? students : selected ? [selected] : []).map((s) => (
            <div key={s.student.id} className="print-break">
              {card(s)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Add classes ─────────────────────────────────────────────────────────────

const addSchema = z
  .object({
    sectionIds: z.array(z.string()).min(1, "Pick at least one class"),
    maxMarks: z.coerce.number<string>().positive("Full marks must be more than 0").max(10_000),
    passMarks: z.coerce.number<string>().min(0, "Pass marks can't be negative"),
  })
  .refine((v) => v.passMarks <= v.maxMarks, { path: ["passMarks"], message: "Pass marks can't be more than full marks" });
type AddValues = z.input<typeof addSchema>;

function AddClassesDialog({ examId, sections, onClose }: { examId: string; sections: Section[]; onClose: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const form = useForm<AddValues, unknown, z.output<typeof addSchema>>({ resolver: zodResolver(addSchema), defaultValues: { sectionIds: [], maxMarks: "100", passMarks: "40" } });
  const errors = form.formState.errors;
  const sorted = [...sections].sort((a, b) => a.grade.level - b.grade.level || a.name.localeCompare(b.name));

  const add = useMutation({
    mutationFn: (v: z.output<typeof addSchema>) => examsApi.addSubjects(examId, v),
    onSuccess: (res) => {
      toast.success(`${formatNumber(res.added)} ${res.added === 1 ? "paper" : "papers"} added${res.skipped ? `, ${res.skipped} already there` : ""}`);
      void qc.invalidateQueries({ queryKey: ["exam", schoolId, examId] });
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !add.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add classes to this exam</DialogTitle>
          <DialogDescription>Every subject each class studies becomes a paper. You can change full and pass marks per paper later.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => add.mutate(v))} className="space-y-4" noValidate>
          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-foreground">Classes</legend>
            {sorted.length === 0 ? (
              <p className="text-sm text-secondary">Every class this year is already in the exam.</p>
            ) : (
              <div className="max-h-56 space-y-0.5 overflow-y-auto rounded-md border border-border p-1.5" aria-invalid={!!errors.sectionIds || undefined}>
                {sorted.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 text-sm hover:bg-muted">
                    <input type="checkbox" value={s.id} className="h-4 w-4 accent-primary" {...form.register("sectionIds")} />
                    <span className="flex-1">
                      {s.grade.name} – {s.name}
                    </span>
                    <span className="text-xs tabular-nums text-muted-foreground">{s._count.enrollments} students</span>
                  </label>
                ))}
              </div>
            )}
            {errors.sectionIds && (
              <p className="mt-1 text-xs text-danger" role="alert">
                {errors.sectionIds.message}
              </p>
            )}
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Full marks" required error={errors.maxMarks?.message}>
              <Input inputMode="decimal" {...form.register("maxMarks")} />
            </FormField>
            <FormField label="Pass marks" required error={errors.passMarks?.message}>
              <Input inputMode="decimal" {...form.register("passMarks")} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={add.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={add.isPending} disabled={sorted.length === 0}>
              Add papers
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
