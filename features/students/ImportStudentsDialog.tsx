"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileUp } from "lucide-react";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCsv, parseCsv, toCsv } from "@/lib/csv";
import { formatNumber } from "@/lib/format";
import { buildImportRows, IMPORT_COLUMNS, IMPORT_EXAMPLE, type ImportRow, type ImportSection } from "@/lib/studentImport";
import { AlertBanner, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui";

type Parsed = { file: string; rows: ImportRow[]; missingColumns: string[] };

const plural = (n: number) => `${formatNumber(n)} ${n === 1 ? "student" : "students"}`;

/** Server errors count rows in the payload ("Row 3: ..."); show the spreadsheet row instead. */
const toSheetRow = (message: string, rows: ImportRow[]) => message.replace(/^Row (\d+):/, (m, n) => (rows[Number(n) - 1] ? `Row ${rows[Number(n) - 1]!.row}:` : m));

export function ImportStudentsDialog({ open, onOpenChange, sections }: { open: boolean; onOpenChange: (v: boolean) => void; sections: ImportSection[] }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);

  const problems = parsed?.rows.filter((r) => r.errors.length) ?? [];
  const ready = parsed && !parsed.missingColumns.length && parsed.rows.length > 0 && problems.length === 0;
  const payloads = parsed?.rows.map((r) => r.payload) ?? [];

  // The dry run does the real admission work and rolls back, so a pass here means the import will pass.
  const check = useMutation({ mutationFn: (rows: unknown[]) => studentsApi.importRows(rows, true) });
  const save = useMutation({
    mutationFn: () => studentsApi.importRows(payloads, false),
    onSuccess: async (res) => {
      await qc.invalidateQueries({ queryKey: ["students", schoolId] });
      toast.success(`${plural(res.imported)} admitted`);
      close(false);
    },
  });

  const close = (o: boolean) => {
    if (save.isPending) return;
    if (!o) {
      setParsed(null);
      check.reset();
      save.reset();
    }
    onOpenChange(o);
  };

  const pick = async (file: File) => {
    check.reset();
    save.reset();
    const result = { file: file.name, ...buildImportRows(parseCsv(await file.text()), sections) };
    setParsed(result);
    if (!result.missingColumns.length && result.rows.length && result.rows.every((r) => !r.errors.length)) check.mutate(result.rows.map((r) => r.payload));
  };

  const template = () => downloadCsv("students-import-template.csv", toCsv([IMPORT_EXAMPLE], IMPORT_COLUMNS.map((c) => ({ header: c, value: (r: typeof IMPORT_EXAMPLE) => r[c] }))));
  const serverError = (check.error ?? save.error) as Error | null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Import students</DialogTitle>
          <DialogDescription>
            Admit a whole class from a spreadsheet. Save it as CSV (UTF-8); each row is admitted like the Admit student form, with an optional guardian. Nothing is saved unless every row is fine.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={template}>
              <Download className="h-4 w-4" aria-hidden />
              Download template
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={save.isPending}>
              <FileUp className="h-4 w-4" aria-hidden />
              {parsed ? "Choose another file" : "Choose CSV file"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void pick(f);
                e.target.value = ""; // let the same file be picked again after fixing it
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Required: first_name, last_name. Class and section must match this year&apos;s names (a class with one section needs no section). Dates as YYYY-MM-DD, gender as M, F or O.
          </p>

          <div aria-live="polite" className="space-y-3">
            {parsed?.missingColumns.length ? (
              <AlertBanner tone="danger" title={`${parsed.file} is missing columns`}>
                Add {parsed.missingColumns.join(" and ")} as column headers, or start from the template.
              </AlertBanner>
            ) : parsed && !parsed.rows.length ? (
              <AlertBanner tone="danger" title={`${parsed.file} has no students`}>Fill in one student per row below the header.</AlertBanner>
            ) : problems.length > 0 ? (
              <AlertBanner tone="danger" title={`${formatNumber(problems.length)} of ${formatNumber(parsed!.rows.length)} rows need fixing`}>
                Fix these in the spreadsheet and choose the file again.
              </AlertBanner>
            ) : check.isPending ? (
              <p className="text-sm text-secondary">Checking {plural(payloads.length)} against the school&apos;s records…</p>
            ) : serverError ? (
              <AlertBanner tone="danger" title="Nothing was imported">
                {toSheetRow(serverError.message, parsed?.rows ?? [])}
              </AlertBanner>
            ) : check.isSuccess && ready ? (
              <AlertBanner tone="success" title={`${plural(payloads.length)} ready to import`}>
                Every row checked against the school&apos;s records, including admission numbers and section places.
              </AlertBanner>
            ) : null}

            {problems.length > 0 && (
              <ul className="max-h-64 space-y-2 overflow-y-auto rounded-md border border-border p-3 text-sm">
                {problems.slice(0, 100).map((r) => (
                  <li key={r.row}>
                    <span className="font-medium text-foreground">
                      Row {r.row} · {r.name}
                    </span>
                    <span className="block text-xs text-danger">{r.errors.join(". ")}</span>
                  </li>
                ))}
                {problems.length > 100 && <li className="text-xs text-muted-foreground">and {formatNumber(problems.length - 100)} more</li>}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!ready || !check.isSuccess}>
            Import {ready ? plural(payloads.length) : "students"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
