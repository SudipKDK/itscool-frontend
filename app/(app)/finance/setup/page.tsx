"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { academicApi, financeApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { npr, toPaisa } from "@/lib/money";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  PageHeader,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function FinanceSetupPage() {
  return (
    <RequirePermission permission="fee.create" module="fees">
      <FinanceSetupContent />
    </RequirePermission>
  );
}

function FinanceSetupContent() {
  const { schoolId } = useAuth();
  const qc = useQueryClient();

  const categories = useQuery({ queryKey: ["fee-categories", schoolId], queryFn: () => financeApi.listCategories() });
  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const grades = useQuery({ queryKey: ["grades", schoolId], queryFn: () => academicApi.listGrades() });

  const defaultYear = years.data?.find((y) => y.isCurrent)?.id ?? years.data?.[0]?.id ?? "";
  const [yearId, setYearId] = useState("");
  const activeYearId = yearId || defaultYear;

  const structures = useQuery({
    queryKey: ["fee-structures", schoolId, activeYearId],
    enabled: !!activeYearId,
    queryFn: () => financeApi.listStructures(activeYearId),
  });

  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [gradeId, setGradeId] = useState("");
  const [feeCategoryId, setFeeCategoryId] = useState("");
  const [label, setLabel] = useState("");
  const [amountRs, setAmountRs] = useState("");
  const [ridersOnly, setRidersOnly] = useState(false);

  const addCat = useMutation({
    mutationFn: () => financeApi.createCategory({ name: catName, description: catDesc.trim() || null }),
    onSuccess: () => {
      toast.success("Fee category added");
      setCatName("");
      setCatDesc("");
      qc.invalidateQueries({ queryKey: ["fee-categories", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addStruct = useMutation({
    mutationFn: () => {
      const amount = toPaisa(amountRs);
      if (!amount || amount <= 0) throw new Error("Enter a positive amount in rupees.");
      return financeApi.createStructure({
        academicYearId: activeYearId,
        gradeId: gradeId || grades.data?.[0]?.id || "",
        feeCategoryId: feeCategoryId || categories.data?.[0]?.id || "",
        label,
        amount,
        ridersOnly,
      });
    },
    onSuccess: () => {
      toast.success("Fee line added");
      setLabel("");
      setAmountRs("");
      setRidersOnly(false);
      qc.invalidateQueries({ queryKey: ["fee-structures", schoolId, activeYearId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const delStruct = useMutation({
    mutationFn: (id: string) => financeApi.deleteStructure(id),
    onSuccess: () => {
      toast.success("Fee line removed");
      qc.invalidateQueries({ queryKey: ["fee-structures", schoolId, activeYearId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee structure"
        subtitle="What each class is billed. Invoicing a class uses this price list."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Fee Categories */}
        <Card className="lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle>Fee categories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addCat.mutate();
              }}
              className="space-y-3 border-b border-border pb-4"
            >
              <FormField label="Category name" required>
                <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Tuition" required />
              </FormField>
              <FormField label="Description (optional)">
                <Input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Monthly / term tuition" />
              </FormField>
              <Button type="submit" size="sm" className="w-full" loading={addCat.isPending}>
                <Plus className="h-4 w-4" />
                Add category
              </Button>
            </form>

            {categories.isLoading ? (
              <div className="h-24 rounded-md bg-muted animate-pulse" />
            ) : !categories.data?.length ? (
              <p className="text-xs text-muted-foreground">No categories yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {categories.data.map((c) => (
                  <div key={c.id} className="py-2 text-sm">
                    <div className="font-medium text-foreground">{c.name}</div>
                    {c.description && <div className="text-xs text-muted-foreground">{c.description}</div>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Fee Structures */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
            <CardTitle>Grade price list</CardTitle>
            <FormField className="min-w-[180px]">
              <NativeSelect
                value={activeYearId}
                onChange={(e) => setYearId(e.target.value)}
                options={(years.data ?? []).map((y) => ({
                  value: y.id,
                  label: `${y.name}${y.isCurrent ? " (current)" : ""}`,
                }))}
              />
            </FormField>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addStruct.mutate();
              }}
              className="grid gap-3 sm:grid-cols-5 items-end rounded-lg border border-border bg-canvas p-3.5"
            >
              <FormField label="Grade" required>
                <NativeSelect
                  value={gradeId || grades.data?.[0]?.id || ""}
                  onChange={(e) => setGradeId(e.target.value)}
                  options={(grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
                />
              </FormField>
              <FormField label="Category" required>
                <NativeSelect
                  value={feeCategoryId || categories.data?.[0]?.id || ""}
                  onChange={(e) => setFeeCategoryId(e.target.value)}
                  options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                />
              </FormField>
              <FormField label="Label" required>
                <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Term 1 tuition" required />
              </FormField>
              <FormField label="Amount (Rs)" required>
                <Input type="number" step="0.01" min="0.01" value={amountRs} onChange={(e) => setAmountRs(e.target.value)} placeholder="15000" required />
              </FormField>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input type="checkbox" checked={ridersOnly} onChange={(e) => setRidersOnly(e.target.checked)} className="h-4 w-4 accent-primary" />
                Only students who ride school transport
              </label>
              <Button type="submit" size="sm" disabled={!activeYearId || !grades.data?.length || !categories.data?.length} loading={addStruct.isPending}>
                Add line
              </Button>
            </form>

            {structures.isLoading ? (
              <div className="h-32 rounded-md bg-muted animate-pulse" />
            ) : structures.error ? (
              <ErrorState error={structures.error} onRetry={() => void structures.refetch()} />
            ) : !structures.data?.length ? (
              <EmptyState title="No fee lines for this year" description="Add fee lines above to enable bulk invoice generation." />
            ) : (
              <div className="space-y-4">
                {/* One block per class, with what a student in it is billed in total. */}
                {Object.values(
                  structures.data.reduce<Record<string, { grade: (typeof structures.data)[number]["grade"]; lines: typeof structures.data }>>((acc, st) => {
                    (acc[st.grade.id] ??= { grade: st.grade, lines: [] }).lines.push(st);
                    return acc;
                  }, {})
                )
                  .sort((a, b) => a.grade.level - b.grade.level)
                  .map(({ grade, lines }) => (
                    <section key={grade.id} aria-label={grade.name} className="overflow-hidden rounded-md border border-border">
                      <header className="flex items-center justify-between bg-muted px-4 py-2 text-sm">
                        <span className="font-medium text-foreground">{grade.name}</span>
                        <span className="tabular-nums text-secondary">
                          Total <span className="font-medium text-foreground">{npr(lines.reduce((a, l) => a + (l.ridersOnly ? 0 : l.amount), 0))}</span>
                          {lines.some((l) => l.ridersOnly) && ` · riders +${npr(lines.reduce((a, l) => a + (l.ridersOnly ? l.amount : 0), 0))}`}
                        </span>
                      </header>
                      <ul className="divide-y divide-border">
                        {lines.map((st) => (
                          <li key={st.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                            <span className="min-w-0 flex-1">
                              <span className="block text-foreground">{st.label}</span>
                              <span className="block text-xs text-muted-foreground">
                                {st.category.name}
                                {st.ridersOnly && " · transport riders only"}
                              </span>
                            </span>
                            <span className="whitespace-nowrap font-medium tabular-nums">{npr(st.amount)}</span>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                              aria-label={`Remove ${st.label} for ${grade.name}`}
                              loading={delStruct.isPending && delStruct.variables === st.id}
                              onClick={() => delStruct.mutate(st.id)}
                            >
                              {!(delStruct.isPending && delStruct.variables === st.id) && <Trash2 className="h-4 w-4" />}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
