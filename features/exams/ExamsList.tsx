"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronRight, FileCheck2, Plus, Trash2 } from "lucide-react";
import { academicApi, examsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useOpenFromUrl } from "@/lib/useOpenFromUrl";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { AcademicYear } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import {
  Badge,
  Button,
  ConfirmDialog,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { GradingScaleEditor } from "./GradingScaleEditor";

const DEFAULTS = { tab: "exams", year: "" };

export function ExamsList() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [url, setUrl] = useUrlState(DEFAULTS);
  const [creating, setCreating] = useOpenFromUrl();
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const admin = can("grade.publish");

  const years = useQuery({ queryKey: ["academic-years", schoolId], enabled: can("academicYear.list"), queryFn: () => academicApi.listYears() });
  const current = years.data?.find((y) => y.isCurrent);
  const yearId = url.year || current?.id || "";
  const exams = useQuery({ queryKey: ["exams", schoolId, yearId], enabled: !years.isLoading, queryFn: () => examsApi.list(yearId || undefined) });

  const del = useMutation({
    mutationFn: (id: string) => examsApi.del(id),
    onSuccess: () => {
      toast.success("Exam deleted");
      setDeleting(null);
      void qc.invalidateQueries({ queryKey: ["exams", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const list = [...(exams.data ?? [])].sort((a, b) => Number(!!a.publishedAt) - Number(!!b.publishedAt) || b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Exams</h1>
          <p className="mt-1 text-sm text-secondary">Set up exams, enter marks, and publish report cards to families.</p>
        </div>
        {admin && url.tab === "exams" && (
          <Button onClick={() => setCreating(true)} disabled={!years.data?.length}>
            <Plus className="h-4 w-4" aria-hidden />
            New exam
          </Button>
        )}
      </header>

      <Tabs value={url.tab} onValueChange={(v) => setUrl({ tab: v })}>
        <TabsList>
          <TabsTrigger value="exams">Exams</TabsTrigger>
          <TabsTrigger value="grading">Grading scale</TabsTrigger>
        </TabsList>

        <TabsContent value="exams" className="space-y-4">
          {(years.data?.length ?? 0) > 1 && (
            <label className="block w-fit space-y-1">
              <span className="block text-xs font-medium text-foreground">Academic year</span>
              <NativeSelect
                className="w-52"
                value={yearId}
                onChange={(e) => setUrl({ year: e.target.value === current?.id ? "" : e.target.value })}
                options={(years.data ?? []).map((y) => ({ value: y.id, label: `${y.name}${y.isCurrent ? " (current)" : ""}` }))}
              />
            </label>
          )}

          {exams.isLoading || years.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : exams.error ? (
            <ErrorState error={exams.error} onRetry={() => void exams.refetch()} />
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-primary" aria-hidden>
                <FileCheck2 className="h-6 w-6" />
              </span>
              <p className="text-base font-medium text-foreground">No exams this year yet</p>
              <p className="mt-1 max-w-sm text-sm text-secondary">
                {years.data?.length ? "Create an exam, add the classes sitting it, and teachers can start entering marks." : "Create an academic year first, in Academic setup."}
              </p>
              {admin && (years.data?.length ? (
                <Button className="mt-5" onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" aria-hidden />
                  New exam
                </Button>
              ) : (
                <Button asChild variant="outline" className="mt-5">
                  <Link href="/setup">Academic setup</Link>
                </Button>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-2xs">
              {list.map((ex) => (
                <li key={ex.id} className="group relative flex items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-muted/50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted text-secondary" aria-hidden>
                    <FileCheck2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/exams/${ex.id}`} className="font-medium text-foreground after:absolute after:inset-0 hover:text-primary">
                      {ex.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {ex.term?.name ?? "No term"} · {formatNumber(ex._count.subjects)} {ex._count.subjects === 1 ? "paper" : "papers"} ·{" "}
                      {ex.publishedAt ? `published ${formatDate(ex.publishedAt, "d MMM yyyy")}` : `created ${formatDate(ex.createdAt, "d MMM yyyy")}`}
                    </p>
                  </div>
                  <Badge variant={ex.publishedAt ? "success" : "warning"}>{ex.publishedAt ? "Published" : "Marks open"}</Badge>
                  {admin && !ex.publishedAt && (
                    <Button variant="ghost" size="icon-sm" className="relative z-10 text-muted-foreground hover:text-danger" aria-label={`Delete ${ex.name}`} onClick={() => setDeleting({ id: ex.id, name: ex.name })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="grading" className="space-y-3">
          {admin && (
            <p className="text-sm text-secondary">
              To change the scale, go to{" "}
              <Link href="/setup" className="font-medium text-primary hover:underline">
                Academic setup → Grading scale
              </Link>
              .
            </p>
          )}
          <GradingScaleEditor readOnly />
        </TabsContent>
      </Tabs>

      {creating && <CreateExamDialog years={years.data ?? []} defaultYear={yearId} onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? ""}?`}
        description="Its papers and any marks entered so far are deleted too. Only unpublished exams can be deleted."
        confirmLabel="Delete exam"
        loading={del.isPending}
        onConfirm={() => deleting && del.mutate(deleting.id)}
      />
    </div>
  );
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Name the exam, e.g. First terminal exam").max(100),
  academicYearId: z.string().min(1, "Choose a year"),
  termId: z.string(),
});
type CreateValues = z.infer<typeof createSchema>;

function CreateExamDialog({ years, defaultYear, onClose }: { years: AcademicYear[]; defaultYear: string; onClose: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const form = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: { name: "", academicYearId: defaultYear, termId: "" } });
  const yearId = useWatch({ control: form.control, name: "academicYearId" });
  const terms = useQuery({ queryKey: ["terms", schoolId, yearId], enabled: !!yearId, queryFn: () => academicApi.listTerms(yearId) });

  const create = useMutation({
    mutationFn: (v: CreateValues) => examsApi.create({ academicYearId: v.academicYearId, termId: v.termId || null, name: v.name }),
    onSuccess: (exam) => {
      toast.success(`${exam.name} created. Now add the classes sitting it.`);
      void qc.invalidateQueries({ queryKey: ["exams", schoolId] });
      router.push(`/exams/${exam.id}`);
    },
    onError: (err: Error) => {
      if (/already/i.test(err.message)) form.setError("name", { message: "An exam with this name already exists this year" });
      else toast.error(err.message);
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !create.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New exam</DialogTitle>
          <DialogDescription>Next you&apos;ll choose which classes sit it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => create.mutate(v))} className="space-y-4" noValidate>
          <FormField label="Exam name" required error={form.formState.errors.name?.message}>
            <Input placeholder="First terminal exam" autoFocus {...form.register("name")} />
          </FormField>
          <FormField label="Academic year" required error={form.formState.errors.academicYearId?.message}>
            <NativeSelect options={years.map((y) => ({ value: y.id, label: `${y.name}${y.isCurrent ? " (current)" : ""}` }))} {...form.register("academicYearId", { onChange: () => form.setValue("termId", "") })} />
          </FormField>
          <FormField label="Term" hint="Optional">
            <NativeSelect placeholder={terms.isLoading ? "Loading terms…" : "No particular term"} options={(terms.data ?? []).map((t) => ({ value: t.id, label: t.name }))} {...form.register("termId")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create exam
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
