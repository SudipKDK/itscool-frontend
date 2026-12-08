"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

export type SetupStep = { key: string; title: string; body: string; href: string; done: boolean; allowed: boolean };

/**
 * First-run guide: what a new school still needs before the dashboard has anything to show.
 * The next open step is the one call to action; done steps collapse to a tick.
 */
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const visible = steps.filter((s) => s.allowed);
  const done = visible.filter((s) => s.done).length;
  const next = visible.find((s) => !s.done);
  if (!next) return null;

  return (
    <Card className="overflow-hidden animate-fade-in">
      <div className="flex flex-col gap-4 border-b border-border px-5 py-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-primary">Getting started</p>
          <h2 className="mt-1 text-lg font-medium text-foreground">Set up your school</h2>
          <p className="mt-1 text-sm text-secondary">A few steps and your dashboard fills with attendance, exams and fees.</p>
        </div>
        <div className="w-full sm:w-48">
          <p className="mb-1.5 text-right text-xs tabular-nums text-muted-foreground">
            {done} of {visible.length} done
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={0}
            aria-valuemax={visible.length}
            aria-valuenow={done}
          >
            <div className="h-full rounded-full bg-primary transition-[width] duration-250 ease-out" style={{ width: `${(done / visible.length) * 100}%` }} />
          </div>
        </div>
      </div>

      <ol className="divide-y divide-border">
        {visible.map((s, i) => {
          const isNext = s === next;
          return (
            <li key={s.key} className={cn("flex items-center gap-4 px-5 py-3.5", isNext && "bg-primary-soft/50")}>
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                  s.done ? "border-transparent bg-primary text-on-primary" : isNext ? "border-primary text-primary" : "border-border text-muted-foreground"
                )}
                aria-hidden
              >
                {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium", s.done ? "text-muted-foreground line-through decoration-border-strong" : "text-foreground")}>
                  {s.title}
                  <span className="sr-only">{s.done ? " (done)" : isNext ? " (next step)" : ""}</span>
                </p>
                {!s.done && <p className="mt-0.5 text-xs text-secondary">{s.body}</p>}
              </div>
              {!s.done && (
                <Link
                  href={s.href}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors duration-150",
                    isNext ? "bg-primary text-on-primary hover:bg-primary-hover" : "text-secondary hover:bg-muted hover:text-foreground"
                  )}
                >
                  {isNext ? "Start" : "Open"}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">: {s.title}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
