import { bandFor, percentOf } from "@/lib/grading";
import { formatDate } from "@/lib/dates";
import { formatNumber, formatRate } from "@/lib/format";
import type { GradeBand, SectionResults } from "@/lib/types";
import { cn } from "@/lib/utils";

type StudentResult = SectionResults["students"][number];

/**
 * One student's report card, as it reads on screen and on paper. Built from the section result sheet,
 * with the school's grading scale applied the same way as the server's PDF (lib/grading mirrors it).
 */
export function ReportCard({
  school,
  examName,
  yearName,
  termName,
  publishedAt,
  sectionLabel,
  outOf,
  subjects,
  result,
  bands,
  teacherNote,
}: {
  school: string;
  examName: string;
  yearName: string;
  termName: string | null;
  publishedAt: string | null;
  sectionLabel: string;
  outOf: number;
  subjects: SectionResults["subjects"];
  result: StudentResult;
  bands: GradeBand[];
  /** The class teacher's remark and conduct grade, if written. */
  teacherNote?: { remark: string | null; conduct: string | null };
}) {
  const overall = bandFor(result.percent, bands);
  return (
    <article className="report-card mx-auto w-full max-w-3xl rounded-lg border border-border bg-surface p-6 text-foreground shadow-2xs sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-col gap-1 border-b border-border pb-4 text-center">
        <p className="text-lg font-medium">{school}</p>
        <p className="text-sm text-secondary">
          Report card · {examName}
          {termName && ` · ${termName}`} · {yearName}
        </p>
        {!publishedAt && <p className="mx-auto mt-1 rounded-md bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">Draft: results not yet published</p>}
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 py-4 text-sm sm:grid-cols-4">
        <Fact label="Student" value={result.student.name} wide />
        <Fact label="Class" value={sectionLabel} />
        <Fact label="Rank" value={result.rank ? `${result.rank} of ${outOf}` : "—"} />
      </dl>

      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Marks by subject</caption>
        <thead>
          <tr className="border-y border-border bg-muted text-xs text-muted-foreground print:bg-transparent">
            <th scope="col" className="px-3 py-2 text-left font-medium">Subject</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Full marks</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Pass marks</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Obtained</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Grade</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((sub) => {
            const score = result.subjects.find((s) => s.examSubjectId === sub.id);
            const pct = score?.entered && score.marks !== null ? percentOf(score.marks, sub.maxMarks) : null;
            const failed = score?.passed === false;
            return (
              <tr key={sub.id} className="border-b border-border">
                <th scope="row" className="px-3 py-2 text-left font-medium">{sub.name}</th>
                <td className="px-3 py-2 text-right tabular-nums text-secondary">{formatNumber(sub.maxMarks)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-secondary">{formatNumber(sub.passMarks)}</td>
                <td className={cn("px-3 py-2 text-right tabular-nums font-medium", failed && "text-danger")}>
                  {!score?.entered ? "—" : score.marks === null ? "Absent" : formatNumber(score.marks)}
                  {failed && <span className="sr-only"> (not passed)</span>}
                </td>
                <td className="px-3 py-2 text-right">{bandFor(pct, bands)?.label ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-medium">
            <th scope="row" className="px-3 py-2.5 text-left">Total</th>
            <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(result.max)}</td>
            <td />
            <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(result.total)}</td>
            <td className="px-3 py-2.5 text-right">{overall?.label ?? "—"}</td>
          </tr>
        </tfoot>
      </table>

      <dl className="mt-5 grid grid-cols-3 gap-4 rounded-md border border-border p-4 text-center">
        <Fact label="Percentage" value={formatRate(result.percent)} center />
        <Fact label="Grade" value={overall ? overall.label : "—"} center />
        <Fact
          label="Result"
          value={result.passed === null ? "Incomplete" : result.passed ? "Passed" : "Not passed"}
          tone={result.passed === false ? "danger" : result.passed ? "success" : undefined}
          center
        />
      </dl>
      {overall?.remark && <p className="mt-3 text-center text-sm text-secondary">{overall.remark}</p>}
      {(teacherNote?.conduct || teacherNote?.remark) && (
        <dl className="mt-5 space-y-3 text-sm">
          {teacherNote.conduct && <Fact label="Conduct" value={teacherNote.conduct} />}
          {teacherNote.remark && (
            <div>
              <dt className="text-xs text-muted-foreground">Class teacher&apos;s remark</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{teacherNote.remark}</dd>
            </div>
          )}
        </dl>
      )}

      <footer className="mt-10 hidden grid-cols-3 gap-6 text-center text-xs text-secondary print:grid">
        {["Class teacher", "Principal", "Parent / guardian"].map((r) => (
          <div key={r} className="border-t border-border-strong pt-1.5">
            {r}
          </div>
        ))}
      </footer>
      <p className="mt-4 text-right text-2xs text-muted-foreground">{publishedAt ? `Published ${formatDate(publishedAt, "d MMMM yyyy")}` : `Printed ${formatDate(new Date(), "d MMMM yyyy")}`}</p>
    </article>
  );
}

function Fact({ label, value, wide, center, tone }: { label: string; value: string; wide?: boolean; center?: boolean; tone?: "danger" | "success" }) {
  return (
    <div className={cn(wide && "col-span-2", center && "text-center")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 font-medium", tone === "danger" && "text-danger", tone === "success" && "text-success")}>{value}</dd>
    </div>
  );
}
