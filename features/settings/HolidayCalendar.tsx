"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { academicApi, schoolsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, todayIso } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Button, ErrorState, FormField, Input } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";

const iso = (d: Date) => formatDate(d, "yyyy-MM-dd");
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The school year at a glance: terms, Saturdays and holidays, one month at a time. AD dates only for now. */
export function HolidayCalendar() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const canEdit = can("academicYear.create");
  const [month, setMonth] = useState(() => todayIso().slice(0, 7));
  const first = new Date(`${month}-01T00:00:00`);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const from = iso(first);
  const to = iso(last);

  const holidays = useQuery({ queryKey: ["holidays", schoolId, from, to], queryFn: () => schoolsApi.holidays(from, to) });
  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const year = years.data?.find((y) => y.isCurrent);
  const terms = useQuery({ queryKey: ["terms", schoolId, year?.id], enabled: !!year, queryFn: () => academicApi.listTerms(year!.id) });

  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["holidays", schoolId] });
  const add = useMutation({
    mutationFn: () => schoolsApi.addHoliday({ date, name: name.trim() }),
    onSuccess: (h) => {
      toast.success(`${h.name} added`);
      setName("");
      setDate("");
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => schoolsApi.removeHoliday(id),
    onSuccess: () => {
      toast.success("Holiday removed");
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const byDate = new Map((holidays.data ?? []).map((h) => [h.date, h]));
  const termOf = (d: string) => (terms.data ?? []).find((t) => t.startDate.slice(0, 10) <= d && d <= t.endDate.slice(0, 10));
  const cells: (Date | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: last.getDate() }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const today = todayIso();
  const shift = (n: number) => setMonth(iso(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] [&>*]:min-w-0">
      <Panel
        title={formatDate(first, "MMMM yyyy")}
        description={year ? `${year.name}${termOf(from) || termOf(to) ? ` · ${[termOf(from)?.name, termOf(to)?.name].filter((x, i, a) => x && a.indexOf(x) === i).join(", ")}` : ""}` : "No current academic year"}
        action={
          <div className="flex gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon-sm" onClick={() => shift(1)} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        }
      >
        {holidays.error ? (
          <div className="p-5">
            <ErrorState error={holidays.error} onRetry={() => void holidays.refetch()} />
          </div>
        ) : (
          <div className="p-4">
            <div className="grid grid-cols-7 gap-1 text-center text-2xs font-medium text-muted-foreground" aria-hidden>
              {WEEK.map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>
            <ol className="grid grid-cols-7 gap-1" aria-label={`Days of ${formatDate(first, "MMMM yyyy")}`}>
              {cells.map((d, i) => {
                if (!d) return <li key={`x${i}`} aria-hidden />;
                const key = iso(d);
                const h = byDate.get(key);
                const sat = d.getDay() === 6;
                const inTerm = !!termOf(key);
                return (
                  <li
                    key={key}
                    className={cn(
                      "min-h-16 rounded-md border p-1.5 text-left text-xs",
                      h ? "border-warning/40 bg-warning-soft" : sat ? "border-transparent bg-muted" : inTerm ? "border-border bg-surface" : "border-dashed border-border bg-canvas",
                      key === today && "ring-2 ring-ring"
                    )}
                  >
                    <span className={cn("block tabular-nums", key === today ? "font-medium text-primary" : "text-secondary")}>{d.getDate()}</span>
                    {h && <span className="mt-0.5 block truncate font-medium text-warning">{h.name}</span>}
                    <span className="sr-only">
                      {formatDate(d, "EEEE d MMMM")}
                      {h ? `: holiday, ${h.name}` : sat ? ": Saturday" : inTerm ? "" : ": outside term"}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary">
              <Legend className="border-warning/40 bg-warning-soft">Holiday</Legend>
              <Legend className="bg-muted">Saturday</Legend>
              <Legend className="border-dashed border-border bg-canvas">Outside term</Legend>
            </p>
          </div>
        )}
      </Panel>

      <div className="space-y-6">
        {canEdit && (
          <Panel title="Add a holiday">
            <form
              className="space-y-3 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (date && name.trim()) add.mutate();
              }}
            >
              <FormField label="Date" required>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </FormField>
              <FormField label="Name" required>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tihar, Chhath" maxLength={100} />
              </FormField>
              <Button type="submit" className="w-full" disabled={!date || !name.trim()} loading={add.isPending}>
                <Plus className="h-4 w-4" aria-hidden />
                Add holiday
              </Button>
            </form>
          </Panel>
        )}
        <Panel title="This month" description="Registers aren't expected on these days">
          {(holidays.data ?? []).length === 0 ? (
            <p className="px-5 py-6 text-sm text-secondary">No holidays in {formatDate(first, "MMMM")}.</p>
          ) : (
            <ul className="divide-y divide-border">
              {holidays.data!.map((h) => (
                <li key={h.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="w-16 shrink-0 tabular-nums text-secondary">{formatDate(`${h.date}T00:00:00`, "EEE d")}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground">{h.name}</span>
                  {canEdit && (
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${h.name}`} onClick={() => remove.mutate(h.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-3 w-3 rounded-sm border border-transparent", className)} aria-hidden />
      {children}
    </span>
  );
}
