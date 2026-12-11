"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { examsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GradeBand } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, ErrorState, Input } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";

const band = z.object({
  label: z.string().trim().min(1, "Name the band").max(10, "10 characters at most"),
  minPercent: z.coerce.number<string | number>().min(0, "0 to 100").max(100, "0 to 100"),
  remark: z.string().trim().max(100, "100 characters at most"),
});
const schema = z.object({ bands: z.array(band).max(20, "20 bands at most") }).superRefine(({ bands }, ctx) => {
  bands.forEach((b, i) => {
    if (bands.findIndex((x) => x.label.trim().toLowerCase() === b.label.trim().toLowerCase()) !== i) ctx.addIssue({ code: "custom", path: ["bands", i, "label"], message: "Already used" });
    if (bands.findIndex((x) => Number(x.minPercent) === Number(b.minPercent)) !== i) ctx.addIssue({ code: "custom", path: ["bands", i, "minPercent"], message: "Two bands can't start at the same %" });
  });
  if (bands.length && !bands.some((b) => Number(b.minPercent) === 0))
    ctx.addIssue({ code: "custom", path: ["bands", "root"], message: "Add a band that starts at 0% (for example NG, Not graded) so every mark gets a grade." });
});
type Values = z.input<typeof schema>;

/** A starting point schools can edit; not an official board scale. */
const COMMON: GradeBand[] = [
  { label: "A+", minPercent: 90, remark: "Outstanding" },
  { label: "A", minPercent: 80, remark: "Excellent" },
  { label: "B+", minPercent: 70, remark: "Very good" },
  { label: "B", minPercent: 60, remark: "Good" },
  { label: "C+", minPercent: 50, remark: "Satisfactory" },
  { label: "C", minPercent: 40, remark: "Acceptable" },
  { label: "D", minPercent: 30, remark: "Basic" },
  { label: "NG", minPercent: 0, remark: "Not graded" },
];

const toForm = (bands: GradeBand[]) => ({ bands: [...bands].sort((a, b) => b.minPercent - a.minPercent).map((b) => ({ label: b.label, minPercent: String(b.minPercent), remark: b.remark ?? "" })) });

/** readOnly: shown for reference (the Exams page); the scale is edited in Academic setup only. */
export function GradingScaleEditor({ readOnly = false }: { readOnly?: boolean }) {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const scale = useQuery({ queryKey: ["grading-scale", schoolId], queryFn: () => examsApi.getScale() });
  const canEdit = !readOnly && can("grade.publish");

  if (scale.isLoading) return <div className="h-80 animate-pulse rounded-md bg-muted" />;
  if (scale.error) return <ErrorState error={scale.error} onRetry={() => void scale.refetch()} />;
  return <ScaleForm key={JSON.stringify(scale.data)} initial={scale.data ?? []} canEdit={canEdit} onSaved={() => qc.invalidateQueries({ queryKey: ["grading-scale", schoolId] })} />;
}

function ScaleForm({ initial, canEdit, onSaved }: { initial: GradeBand[]; canEdit: boolean; onSaved: () => void }) {
  const form = useForm<Values, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: toForm(initial) });
  const { fields, append, remove, replace } = useFieldArray({ control: form.control, name: "bands" });
  const watched = useWatch({ control: form.control, name: "bands" }) ?? [];
  const errors = form.formState.errors.bands;

  const save = useMutation({
    mutationFn: (v: z.output<typeof schema>) => examsApi.setScale(v.bands.map((b) => ({ label: b.label, minPercent: b.minPercent, remark: b.remark || null }))),
    onSuccess: () => {
      toast.success("Grading scale saved. New results use it right away.");
      onSaved();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // The bar: each band runs from its minimum up to the next band's minimum.
  const sorted = watched
    .map((b) => ({ label: b.label, min: Number(b.minPercent) }))
    .filter((b) => b.label && Number.isFinite(b.min) && b.min >= 0 && b.min <= 100)
    .sort((a, b) => a.min - b.min);

  return (
    <Panel
      title="Grading scale"
      description="A percentage gets the highest band it reaches. Applies to every exam in this school."
      action={
        canEdit && fields.length === 0 ? (
          <Button variant="outline" size="sm" onClick={() => replace(toForm(COMMON).bands)}>
            Start from a common scale
          </Button>
        ) : undefined
      }
    >
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
        <div className="space-y-5 p-5">
          {sorted.length > 0 && (
            <figure>
              <div className="flex h-8 overflow-hidden rounded-md border border-border" aria-hidden>
                {sorted[0]!.min > 0 && <div className="flex items-center justify-center bg-muted text-2xs text-muted-foreground" style={{ width: `${sorted[0]!.min}%` }} />}
                {sorted.map((b, i) => {
                  const to = sorted[i + 1]?.min ?? 100;
                  return (
                    <div
                      key={`${b.label}-${b.min}`}
                      className={cn("flex items-center justify-center border-l-2 border-surface text-xs font-medium", i === sorted.length - 1 ? "bg-primary text-on-primary" : "bg-primary-soft text-primary")}
                      style={{ width: `${to - b.min}%` }}
                      title={`${b.label}: ${b.min}% to ${to}%`}
                    >
                      {to - b.min >= 6 && b.label}
                    </div>
                  );
                })}
              </div>
              <figcaption className="mt-1 flex justify-between text-2xs tabular-nums text-muted-foreground">
                <span>0%</span>
                <span>100%</span>
              </figcaption>
            </figure>
          )}

          {fields.length === 0 ? (
            <p className="py-6 text-center text-sm text-secondary">No bands yet. Results show percentages only until you add some.</p>
          ) : (
            <div className="space-y-2">
              <div className="hidden grid-cols-[6rem_7rem_minmax(0,1fr)_2.5rem] gap-2 text-xs font-medium text-muted-foreground sm:grid">
                <span>Band</span>
                <span>From %</span>
                <span>Remark on the report card</span>
              </div>
              {fields.map((f, i) => {
                const e = errors?.[i];
                return (
                  <div key={f.id} className="grid grid-cols-[5rem_6rem_minmax(0,1fr)_2.5rem] items-start gap-2 sm:grid-cols-[6rem_7rem_minmax(0,1fr)_2.5rem]">
                    <div>
                      <Input aria-label={`Band ${i + 1} name`} disabled={!canEdit} aria-invalid={!!e?.label || undefined} className="font-medium" {...form.register(`bands.${i}.label`)} />
                      {e?.label && <p className="mt-0.5 text-xs text-danger">{e.label.message}</p>}
                    </div>
                    <div>
                      <Input aria-label={`Band ${i + 1} starts at percent`} inputMode="decimal" disabled={!canEdit} aria-invalid={!!e?.minPercent || undefined} className="tabular-nums" {...form.register(`bands.${i}.minPercent`)} />
                      {e?.minPercent && <p className="mt-0.5 text-xs text-danger">{e.minPercent.message}</p>}
                    </div>
                    <div>
                      <Input aria-label={`Band ${i + 1} remark`} disabled={!canEdit} placeholder="Optional" {...form.register(`bands.${i}.remark`)} />
                      {e?.remark && <p className="mt-0.5 text-xs text-danger">{e.remark.message}</p>}
                    </div>
                    {canEdit && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} aria-label={`Remove band ${watched[i]?.label || i + 1}`} className="text-muted-foreground hover:text-danger">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {errors?.root?.message && <p className="px-5 pb-3 text-sm text-danger">{errors.root.message}</p>}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
            <Button type="button" variant="outline" onClick={() => append({ label: "", minPercent: "", remark: "" })} disabled={fields.length >= 20}>
              <Plus className="h-4 w-4" aria-hidden />
              Add band
            </Button>
            <span className="ml-auto" />
            {form.formState.isDirty && (
              <Button type="button" variant="ghost" onClick={() => form.reset(toForm(initial))}>
                Discard
              </Button>
            )}
            <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty}>
              Save scale
            </Button>
          </div>
        )}
      </form>
    </Panel>
  );
}
