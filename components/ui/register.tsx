import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/lib/types";

/**
 * The register cell: itscool's one signature detail. Attendance is shown the way a paper register
 * shows it, a small ruled cell holding a letter. Present is plain ink; only the exceptions carry colour.
 */
const CELL: Record<AttendanceStatus, { letter: string; label: string; className: string; strip: string }> = {
  PRESENT: { letter: "P", label: "Present", className: "border-border-strong text-foreground", strip: "bg-foreground/70" },
  ABSENT: { letter: "A", label: "Absent", className: "border-danger/40 bg-danger-soft text-danger", strip: "bg-danger" },
  LATE: { letter: "L", label: "Late", className: "border-warning/40 bg-warning-soft text-warning", strip: "bg-warning" },
  HALF_DAY: { letter: "H", label: "Half day", className: "border-warning/40 bg-warning-soft text-warning", strip: "bg-warning/70" },
  EXCUSED: { letter: "E", label: "Excused", className: "border-info/40 bg-info-soft text-info", strip: "bg-info" },
};

/** One cell: the status letter in its ruled box. `null` is a register not yet marked. */
export function RegisterCell({ status, className }: { status: AttendanceStatus | null; className?: string }) {
  if (!status) {
    return <span className={cn("inline-block h-5 w-5 shrink-0 rounded-sm border border-dashed border-border-strong", className)} aria-label="Not marked" role="img" />;
  }
  const c = CELL[status];
  return (
    <span
      role="img"
      aria-label={c.label}
      title={c.label}
      className={cn("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border font-mono text-2xs font-medium leading-none", c.className, className)}
    >
      {c.letter}
    </span>
  );
}

/** Order the strip reads in: the present ink first, then the exceptions, then whoever is unmarked. */
const STRIP_ORDER: AttendanceStatus[] = ["PRESENT", "LATE", "HALF_DAY", "EXCUSED", "ABSENT"];
const MAX_CELLS = 60;

/**
 * A whole class on one ruled line: one tick per enrolled student, coloured by their mark. Large
 * sections are drawn to scale in at most 60 ticks so a row never wraps.
 */
export function RegisterStrip({ counts, enrolled, className }: { counts: Partial<Record<AttendanceStatus, number>>; enrolled: number; className?: string }) {
  const scale = enrolled > MAX_CELLS ? MAX_CELLS / enrolled : 1;
  const ticks: string[] = [];
  for (const s of STRIP_ORDER) for (let i = 0; i < Math.round((counts[s] ?? 0) * scale); i++) ticks.push(CELL[s].strip);
  const total = Math.round(enrolled * scale);
  while (ticks.length < total) ticks.push("");
  const summary = STRIP_ORDER.filter((s) => counts[s]).map((s) => `${counts[s]} ${CELL[s].label.toLowerCase()}`);
  const marked = STRIP_ORDER.reduce((n, s) => n + (counts[s] ?? 0), 0);
  if (marked < enrolled) summary.push(`${enrolled - marked} not marked`);

  return (
    <div className={cn("flex items-center gap-0.5", className)} role="img" aria-label={summary.join(", ") || "Not taken"}>
      {ticks.slice(0, MAX_CELLS).map((fill, i) => (
        <span key={i} className={cn("h-3.5 w-1.5 shrink-0 rounded-xs", fill || "border border-border-strong")} />
      ))}
    </div>
  );
}
