"use client";

import { formatDate } from "@/lib/dates";
import { formatRate } from "@/lib/format";
import type { AttendanceCounts } from "@/lib/types";
import { cn } from "@/lib/utils";

type Day = { date: string; counts: AttendanceCounts; rate: number | null };

/** Rate bands. Colour is never the only signal: each cell has a full text label, and the legend names the bands. */
const BANDS = [
  { min: 95, label: "95% and above", cell: "bg-success" },
  { min: 85, label: "85–95%", cell: "bg-success/50" },
  { min: 75, label: "75–85%", cell: "bg-warning/70" },
  { min: 0, label: "Below 75%", cell: "bg-danger" },
] as const;
const bandFor = (rate: number) => BANDS.find((b) => rate >= b.min)!;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const iso = (d: Date) => formatDate(d, "yyyy-MM-dd");

/** Weeks run left to right, days of the week top to bottom (Sunday first, as Nepali schools count the week). */
export function CalendarHeatmap({ from, to, days }: { from: string; to: string; days: Day[] }) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const start = new Date(`${from}T00:00:00`);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(`${to}T00:00:00`);

  const weeks: Date[][] = [];
  for (const d = new Date(start); d <= end; ) {
    const week: Date[] = [];
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) week.push(new Date(d));
    weeks.push(week);
  }

  return (
    <figure className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1" role="grid" aria-label={`Daily attendance from ${formatDate(from, "d MMM")} to ${formatDate(to, "d MMM yyyy")}`}>
          <div className="mr-1 grid grid-rows-7 gap-1 pt-5 text-2xs text-muted-foreground" aria-hidden>
            {WEEKDAYS.map((w, i) => (
              <span key={w} className="flex h-4 items-center">
                {i % 2 === 1 ? w : ""}
              </span>
            ))}
          </div>
          {weeks.map((week, wi) => {
            const firstOfMonth = week.find((d) => d.getDate() === 1);
            return (
              <div key={wi} role="row" className="grid grid-rows-[1rem_repeat(7,1rem)] gap-1">
                <span className="text-2xs text-muted-foreground" aria-hidden>
                  {(wi === 0 || firstOfMonth) && formatDate(firstOfMonth ?? week[0]!, "MMM")}
                </span>
                {week.map((d) => {
                  const key = iso(d);
                  const inRange = key >= from && key <= to;
                  const day = byDate.get(key);
                  const label = !inRange
                    ? ""
                    : day
                      ? `${formatDate(d, "EEE d MMM")}: ${formatRate(day.rate)} (${day.counts.ABSENT ?? 0} absent)`
                      : `${formatDate(d, "EEE d MMM")}: no register`;
                  return (
                    <span
                      key={key}
                      role="gridcell"
                      aria-label={label || undefined}
                      aria-hidden={!inRange || undefined}
                      title={label || undefined}
                      className={cn(
                        "h-4 w-4 rounded-sm",
                        !inRange ? "bg-transparent" : day?.rate != null ? bandFor(day.rate).cell : "bg-muted ring-1 ring-inset ring-border"
                      )}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary">
        {BANDS.map((b) => (
          <span key={b.label} className="inline-flex items-center gap-1.5">
            <span className={cn("h-3 w-3 rounded-sm", b.cell)} aria-hidden />
            {b.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-muted ring-1 ring-inset ring-border" aria-hidden />
          No register
        </span>
      </figcaption>
    </figure>
  );
}
