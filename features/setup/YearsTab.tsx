"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Trash2 } from "lucide-react";
import { academicApi } from "@/lib/api";
import { formatDate, toInputDate } from "@/lib/dates";
import type { AcademicYear } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
} from "@/components/ui";

export function YearsTab({
  years,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  years: AcademicYear[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // Unticked by default once a year exists: a new year shouldn't silently replace the running one.
  const [isCurrentChoice, setIsCurrent] = useState<boolean | null>(null);
  const isCurrent = isCurrentChoice ?? years.length === 0;
  const datesOutOfOrder = !!startDate && !!endDate && endDate <= startDate;
  const [termTarget, setTermTarget] = useState<AcademicYear | null>(null);
  const [termName, setTermName] = useState("");
  const [termStart, setTermStart] = useState("");
  const [termEnd, setTermEnd] = useState("");

  const createYear = useMutation({
    mutationFn: () => academicApi.createYear({ name, startDate, endDate, isCurrent }),
    onSuccess: () => {
      toast.success("Academic year created");
      setName("");
      setStartDate("");
      setEndDate("");
      setIsCurrent(null);
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setCurrent = useMutation({
    mutationFn: (id: string) => academicApi.setCurrentYear(id),
    onSuccess: () => {
      toast.success("Current academic year updated");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createTerm = useMutation({
    mutationFn: () => academicApi.createTerm(termTarget!.id, { name: termName, startDate: termStart, endDate: termEnd }),
    onSuccess: () => {
      toast.success("Term added");
      setTermTarget(null);
      setTermName("");
      setTermStart("");
      setTermEnd("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1 h-fit">
        <CardHeader>
          <CardTitle>Add academic year</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!datesOutOfOrder) createYear.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="2026-2027" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start date" required>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </FormField>
              <FormField label="End date" required error={datesOutOfOrder ? "Must be after the start date" : undefined}>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => setIsCurrent(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Set as current academic year
            </label>
            <Button type="submit" className="w-full" loading={createYear.isPending}>
              <Plus className="h-4 w-4" />
              Create year
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2 space-y-4">
        {loading ? (
          <div className="h-40 rounded-lg border border-border bg-surface animate-pulse" />
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : years.length === 0 ? (
          <EmptyState title="No academic years" description="Create your first academic year to start adding sections and terms." />
        ) : (
          years.map((y) => (
            <Card key={y.id}>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle>{y.name}</CardTitle>
                    {y.isCurrent && <Badge variant="success">Current</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {formatDate(y.startDate)} – {formatDate(y.endDate)} · {y._count?.sections ?? 0} section(s)
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {!y.isCurrent && (
                    <Button size="xs" variant="outline" loading={setCurrent.isPending} onClick={() => setCurrent.mutate(y.id)}>
                      <Check className="h-3.5 w-3.5" />
                      Set current
                    </Button>
                  )}
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setTermTarget(y);
                      setTermStart(toInputDate(y.startDate));
                      setTermEnd(toInputDate(y.endDate));
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add term
                  </Button>
                  <Button
                    aria-label={`Delete ${y.name}`}
                    size="xs"
                    variant="ghost"
                    className="text-danger hover:bg-danger-soft"
                    onClick={() =>
                      onDelete(`year "${y.name}"`, async () => {
                        await academicApi.deleteYear(y.id);
                        toast.success("Academic year deleted");
                        onRefresh();
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {!y.terms?.length ? (
                  <p className="text-xs text-muted-foreground">No terms configured for this year.</p>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {y.terms.map((t) => (
                      <div key={t.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <span className="font-medium text-foreground">{t.name}</span>
                          <span className="ml-2 text-muted-foreground tabular-nums">
                            {formatDate(t.startDate)} – {formatDate(t.endDate)}
                          </span>
                        </div>
                        <Button
                          aria-label={`Delete ${t.name}`}
                          size="xs"
                          variant="ghost"
                          className="text-danger hover:bg-danger-soft"
                          onClick={() =>
                            onDelete(`term "${t.name}"`, async () => {
                              await academicApi.deleteTerm(y.id, t.id);
                              toast.success("Term deleted");
                              onRefresh();
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!termTarget} onOpenChange={(o) => !o && setTermTarget(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Add a term to {termTarget?.name}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTerm.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Term name" required>
              <Input value={termName} onChange={(e) => setTermName(e.target.value)} placeholder="Term 1" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start date" required>
                <Input type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)} required />
              </FormField>
              <FormField label="End date" required>
                <Input type="date" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} required />
              </FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTermTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={createTerm.isPending}>
                Add term
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
