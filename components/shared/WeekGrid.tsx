"use client";

import type { Day, TimetableEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Trash2 } from "lucide-react";

const SHORT_DAY: Record<Day, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};

// Nepali school week: Sunday to Friday, Saturday off. Indexed like Date.getDay().
const WEEK: Day[] = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export function WeekGrid({
  entries,
  mode = "section",
  onDelete,
  emptyText = "No classes scheduled.",
}: {
  entries: TimetableEntry[];
  mode?: "section" | "teacher" | "room";
  onDelete?: (entry: TimetableEntry) => void;
  emptyText?: string;
}) {
  if (!entries.length) {
    return (
      <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
        {emptyText}
      </div>
    );
  }

  const today = WEEK[new Date().getDay()];
  const visibleDays = entries.some((e) => e.dayOfWeek === "SATURDAY") ? WEEK : WEEK.slice(0, 6);

  return (
    <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", visibleDays.length === 7 ? "xl:grid-cols-7" : "xl:grid-cols-6")}>
      {visibleDays.map((day) => {
        const dayEntries = entries
          .filter((e) => e.dayOfWeek === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const isToday = day === today;

        return (
          <div
            key={day}
            className={cn(
              "flex flex-col rounded-lg border bg-surface p-3 min-h-[160px]",
              isToday ? "border-primary/50 ring-1 ring-primary/20" : "border-border"
            )}
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2">
              <span className={cn("text-xs font-medium", isToday ? "text-primary" : "text-secondary")}>{SHORT_DAY[day]}</span>
              {isToday && <span className="text-2xs text-primary">Today</span>}
            </div>

            {dayEntries.length === 0 ? (
              <p className="my-auto text-center text-2xs text-muted-foreground">No lessons</p>
            ) : (
              <div className="space-y-2">
                {dayEntries.map((entry) => {
                  const className = `${entry.section.grade.name} – ${entry.section.name}`;
                  const subline =
                    mode === "section"
                      ? entry.classSubject.teacher?.user.email ?? "Unassigned teacher"
                      : mode === "teacher"
                      ? className
                      : `${className} · ${entry.classSubject.teacher?.user.email ?? "No teacher"}`;

                  return (
                    <div
                      key={entry.id}
                      className="group relative rounded-lg border border-border bg-canvas/70 p-2.5 text-xs transition-colors hover:border-border-strong"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                          {entry.startTime}–{entry.endTime}
                        </span>
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(entry)}
                            className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger group-hover:opacity-100"
                            title="Remove lesson"
                            aria-label="Remove lesson"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 font-medium text-foreground truncate" title={entry.classSubject.subject.name}>
                        {entry.classSubject.subject.name}
                      </div>
                      <div className="mt-0.5 text-2xs text-secondary truncate" title={subline}>
                        {subline}
                      </div>
                      {(entry.room || entry.period) && (
                        <div className="mt-1 flex flex-wrap gap-1 text-2xs text-muted-foreground">
                          {entry.period && <span className="rounded bg-muted px-1.5 py-0.5">{entry.period.name}</span>}
                          {entry.room && <span className="rounded bg-muted px-1.5 py-0.5">{entry.room.name}</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
