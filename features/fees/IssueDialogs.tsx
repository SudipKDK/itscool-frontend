"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { api, financeApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toPaisa } from "@/lib/money";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  NativeSelect,
} from "@/components/ui";

export function CreateInvoiceDialog({
  years,
  onClose,
  onCreated,
}: {
  years: { id: string; name: string; isCurrent: boolean }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { schoolId } = useAuth();
  const students = useQuery({
    queryKey: ["students-invoice-select", schoolId],
    queryFn: () =>
      api.listAll((page) =>
        studentsApi.list({ status: "ACTIVE", pageSize: 100, page }),
      ),
  });
  const categories = useQuery({
    queryKey: ["fee-categories", schoolId],
    queryFn: () => financeApi.listCategories(),
  });

  const defaultYear = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";
  const [studentId, setStudentId] = useState("");
  const [academicYearId, setAcademicYearId] = useState(defaultYear);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
  );
  const [items, setItems] = useState<
    { description: string; amountRs: string; feeCategoryId: string }[]
  >([{ description: "", amountRs: "", feeCategoryId: "" }]);

  const create = useMutation({
    mutationFn: () => {
      const parsed = items.map((it) => {
        const amount = toPaisa(it.amountRs);
        if (!amount || amount <= 0)
          throw new Error("Each item must have a positive NPR amount.");
        return {
          description: it.description,
          amount,
          feeCategoryId: it.feeCategoryId || null,
        };
      });
      return financeApi.createInvoice({
        studentId,
        academicYearId,
        title,
        dueDate,
        items: parsed,
      });
    },
    onSuccess: () => {
      toast.success("Invoice issued");
      onCreated();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Issue single invoice</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Student" required>
              <NativeSelect
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="Select student"
                required
                options={(students.data?.data ?? []).map((s) => ({
                  value: s.id,
                  label: `${s.firstName} ${s.lastName}${s.admissionNumber ? ` (${s.admissionNumber})` : ""}`,
                }))}
              />
            </FormField>
            <FormField label="Academic year" required>
              <NativeSelect
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                options={years.map((y) => ({ value: y.id, label: y.name }))}
              />
            </FormField>
            <FormField label="Title" required>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Term 1 Tuition"
                required
              />
            </FormField>
            <FormField label="Due date" required>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">
                Line items (NPR)
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  setItems([
                    ...items,
                    { description: "", amountRs: "", feeCategoryId: "" },
                  ])
                }
              >
                <Plus className="h-3 w-3" />
                Add line
              </Button>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5">
                  <Input
                    value={it.description}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = {
                        ...next[idx]!,
                        description: e.target.value,
                      };
                      setItems(next);
                    }}
                    placeholder="Description"
                    required
                  />
                </div>
                <div className="col-span-3">
                  <NativeSelect
                    value={it.feeCategoryId}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = {
                        ...next[idx]!,
                        feeCategoryId: e.target.value,
                      };
                      setItems(next);
                    }}
                    placeholder="Category"
                    options={(categories.data ?? []).map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={it.amountRs}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...next[idx]!, amountRs: e.target.value };
                      setItems(next);
                    }}
                    placeholder="Amount (Rs)"
                    required
                  />
                </div>
                <div className="col-span-1 text-right">
                  {items.length > 1 && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-danger hover:bg-danger-soft"
                      onClick={() =>
                        setItems(items.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!studentId}
              loading={create.isPending}
            >
              Issue invoice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BulkGenerateDialog({
  years,
  grades,
  onClose,
  onGenerated,
}: {
  years: { id: string; name: string; isCurrent: boolean }[];
  grades: { id: string; name: string }[];
  onClose: () => void;
  onGenerated: () => void;
}) {
  const defaultYear = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";
  const [academicYearId, setAcademicYearId] = useState(defaultYear);
  const [gradeIds, setGradeIds] = useState<string[]>(grades.map((g) => g.id));
  const [labelsRaw, setLabelsRaw] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
  );

  const toggleGrade = (id: string) =>
    setGradeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const generate = useMutation({
    mutationFn: () => {
      const labels = labelsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return financeApi.generateInvoices({
        academicYearId,
        gradeIds,
        ...(labels.length > 0 && { labels }),
        title,
        dueDate,
      });
    },
    onSuccess: (res) => {
      toast.success(
        `Created ${res.created} invoice(s), skipped ${res.skipped}`,
      );
      onGenerated();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Bulk generate invoices</DialogTitle>
          <DialogDescription>
            Bills all active students in the selected grades from the
            year&apos;s fee structures. Re-running with the same title safely
            skips already-billed students.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generate.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Academic year" required>
            <NativeSelect
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              options={years.map((y) => ({ value: y.id, label: y.name }))}
            />
          </FormField>
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">Grades</span>
            <div className="flex flex-wrap gap-2">
              {grades.map((g) => (
                <label
                  key={g.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={gradeIds.includes(g.id)}
                    onChange={() => toggleGrade(g.id)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  {g.name}
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Invoice title" required>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Term 1 fees"
                required
              />
            </FormField>
            <FormField label="Due date" required>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </FormField>
          </div>
          <FormField
            label="Filter fee labels (optional)"
            hint="Comma-separated, e.g. Term 1 tuition. Leave blank to bill all lines."
          >
            <Input
              value={labelsRaw}
              onChange={(e) => setLabelsRaw(e.target.value)}
              placeholder="All fee lines"
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!gradeIds.length}
              loading={generate.isPending}
            >
              Generate invoices
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
