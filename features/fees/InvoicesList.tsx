"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, Download, Layers, Plus, Receipt, Search, SearchX, X } from "lucide-react";
import { academicApi, financeApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDate, todayIso } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { npr, nprWhole } from "@/lib/money";
import { INVOICE_STATUSES, type InvoiceListItem } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn, humanize } from "@/lib/utils";
import { Badge, Button, Input, NativeSelect, StatCard, statusBadgeVariant } from "@/components/ui";
import { CardCheckbox, DataTable, columnHelper, selectColumn, type ColumnVisibilityState, type RowSelectionState } from "@/components/data-table/DataTable";
import { useStoredState } from "@/components/data-table/SavedViews";
import { BulkGenerateDialog, CreateInvoiceDialog } from "./IssueDialogs";
import { PaymentDialog, type PayableInvoice } from "./PaymentDialog";

const DEFAULTS = { q: "", status: "", grade: "", page: "1", size: "20" };
const NO_ROWS: InvoiceListItem[] = [];
const daysLate = (due: string) => Math.floor((Date.parse(todayIso()) - Date.parse(due.slice(0, 10))) / 86_400_000);

const h = columnHelper<InvoiceListItem>();

function useColumns(onPay: (inv: InvoiceListItem) => void, canCollect: boolean) {
  return h.columns([
    selectColumn<InvoiceListItem>((i) => i.number),
    h.accessor("number", {
      header: "Invoice",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <Link href={`/finance/invoices/${row.original.id}`} className="whitespace-nowrap font-mono text-xs font-medium text-foreground hover:text-primary">
          {row.original.number}
        </Link>
      ),
    }),
    h.accessor((i) => i.student.name, {
      id: "student",
      header: "Student",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-0">
          <Link href={`/students/${row.original.student.id}?tab=fees`} className="block truncate font-medium text-foreground hover:text-primary">
            {row.original.student.name}
          </Link>
          <span className="block truncate text-xs text-muted-foreground">{row.original.student.className ?? "Not enrolled"}</span>
        </div>
      ),
    }),
    h.accessor("title", { header: "For", enableSorting: false, cell: (c) => <span className="whitespace-nowrap text-secondary">{c.getValue()}</span> }),
    h.accessor("dueDate", {
      header: "Due",
      enableSorting: false,
      cell: ({ row }) => {
        const late = row.original.status === "OVERDUE" ? daysLate(row.original.dueDate) : 0;
        return (
          <span className="whitespace-nowrap tabular-nums">
            <span className="text-secondary">{formatDate(row.original.dueDate, "d MMM yyyy")}</span>
            {late > 0 && <span className="block text-xs text-danger">{late} {late === 1 ? "day" : "days"} late</span>}
          </span>
        );
      },
    }),
    h.accessor("totalDue", { header: "Amount", enableSorting: false, cell: (c) => <span className="block text-right tabular-nums text-secondary">{npr(c.getValue())}</span> }),
    h.accessor("netPaid", { header: "Paid", enableSorting: false, cell: (c) => <span className="block text-right tabular-nums text-secondary">{npr(c.getValue())}</span> }),
    h.accessor("balance", {
      header: "Balance",
      enableSorting: false,
      enableHiding: false,
      cell: (c) => <span className={cn("block text-right font-medium tabular-nums", c.getValue() > 0 ? "text-foreground" : "text-muted-foreground")}>{npr(c.getValue())}</span>,
    }),
    h.accessor("status", { header: "Status", enableSorting: false, cell: (c) => <Badge variant={statusBadgeVariant(c.getValue())}>{humanize(c.getValue())}</Badge> }),
    h.display({
      id: "pay",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      cell: ({ row }) =>
        canCollect && row.original.balance > 0 && row.original.status !== "VOID" ? (
          <Button size="xs" variant="outline" onClick={() => onPay(row.original)}>
            Record payment
          </Button>
        ) : null,
    }),
  ]);
}

export function InvoicesList() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [url, setUrl, queryString] = useUrlState(DEFAULTS);
  const [paying, setPaying] = useState<PayableInvoice | null>(null);
  const [issuing, setIssuing] = useState<null | "one" | "bulk">(null);
  const [columns, setColumns] = useStoredState<ColumnVisibilityState>(`itscool.invoices.columns.${schoolId}`, { netPaid: false });
  const [selection, setSelection] = useState<{ key: string; value: RowSelectionState }>({ key: "", value: {} });
  const rowSelection = selection.key === queryString ? selection.value : {};

  const [search, setSearch] = useState(url.q);
  useEffect(() => {
    if (search.trim() === url.q) return;
    const t = setTimeout(() => setUrl({ q: search.trim(), page: "1" }), 300);
    return () => clearTimeout(t);
  }, [search, url.q, setUrl]);

  const years = useQuery({ queryKey: ["academic-years", schoolId], enabled: can("academicYear.list"), queryFn: () => academicApi.listYears() });
  const yearId = years.data?.find((y) => y.isCurrent)?.id;
  const grades = useQuery({ queryKey: ["grades", schoolId], enabled: can("classroom.list"), queryFn: () => academicApi.listGrades() });
  const page = Math.max(1, Number(url.page) || 1);
  const pageSize = [20, 50, 100].includes(Number(url.size)) ? Number(url.size) : 20;
  const filtered = !!(url.q || url.status || url.grade);

  const invoices = useQuery({
    queryKey: ["invoices", schoolId, yearId, url.q, url.status, url.grade, page, pageSize],
    enabled: !years.isLoading,
    queryFn: () => financeApi.listInvoices({ page, pageSize, academicYearId: yearId, search: url.q || undefined, status: url.status || undefined, gradeId: url.grade || undefined }),
    placeholderData: keepPreviousData,
  });
  // Headline numbers for the year, and this month's collection.
  const dues = useQuery({ queryKey: ["fee-dues", schoolId, yearId], enabled: !!yearId, queryFn: () => financeApi.outstandingReport(yearId!) });
  const monthStart = `${todayIso().slice(0, 8)}01`;
  const month = useQuery({ queryKey: ["fee-collection", schoolId, monthStart], queryFn: () => financeApi.collectionReport(monthStart, todayIso()) });

  const remind = useMutation({
    mutationFn: (ids: string[]) => financeApi.sendReminders({ invoiceIds: ids }),
    onSuccess: (r) => {
      toast.success(r.sent ? `Reminders sent for ${formatNumber(r.sent)} ${r.sent === 1 ? "invoice" : "invoices"}${r.skipped ? ` (${r.skipped} already paid or void)` : ""}` : "Nothing to remind: those invoices are paid or void");
      setSelection({ key: "", value: {} });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const cols = useColumns((inv) => setPaying(inv), can("fee.collect"));
  const exportRows = (rows: InvoiceListItem[]) =>
    downloadCsv(
      `invoices-${todayIso()}.csv`,
      toCsv(rows, [
        { header: "Invoice", value: (i) => i.number },
        { header: "Student", value: (i) => i.student.name },
        { header: "Admission number", value: (i) => i.student.admissionNumber },
        { header: "Class", value: (i) => i.student.className },
        { header: "For", value: (i) => i.title },
        { header: "Issued", value: (i) => i.issuedAt.slice(0, 10) },
        { header: "Due", value: (i) => i.dueDate.slice(0, 10) },
        { header: "Amount (Rs)", value: (i) => (i.totalDue / 100).toFixed(2) },
        { header: "Paid (Rs)", value: (i) => (i.netPaid / 100).toFixed(2) },
        { header: "Balance (Rs)", value: (i) => (i.balance / 100).toFixed(2) },
        { header: "Status", value: (i) => humanize(i.status) },
      ])
    );
  const clear = () => {
    setSearch("");
    setUrl({ q: "", status: "", grade: "", page: "1" });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Fees</h1>
          <p className="mt-1 text-sm text-secondary">Invoices, payments and receipts for {years.data?.find((y) => y.isCurrent)?.name ?? "this year"}.</p>
        </div>
        {can("fee.create") && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setIssuing("bulk")}>
              <Layers className="h-4 w-4" aria-hidden />
              Invoice a class
            </Button>
            <Button onClick={() => setIssuing("one")}>
              <Plus className="h-4 w-4" aria-hidden />
              New invoice
            </Button>
          </div>
        )}
      </header>

      <section aria-label="This year at a glance" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Collected this month" loading={month.isLoading} value={month.data ? nprWhole(month.data.net) : "—"} hint={month.data ? `${formatNumber(month.data.payments)} payments` : undefined} />
        <StatCard
          label="Collected this year"
          loading={dues.isLoading}
          value={dues.data ? nprWhole(dues.data.collected) : "—"}
          hint={dues.data && dues.data.billed ? `${Math.round((dues.data.collected / dues.data.billed) * 100)}% of ${nprWhole(dues.data.billed)} billed` : undefined}
        />
        <StatCard label="Outstanding" loading={dues.isLoading} value={dues.data ? nprWhole(dues.data.outstanding) : "—"} hint={dues.data ? `${formatNumber(dues.data.students.length)} students owe` : undefined} />
        <StatCard label="Overdue" loading={dues.isLoading} value={dues.data ? nprWhole(dues.data.overdue) : "—"} tone={dues.data?.overdue ? "danger" : "default"} hint={<Link href="/finance/reports" className="text-primary hover:underline">See who owes</Link>} />
      </section>

      <DataTable
        caption="Invoices"
        numericColumns={["totalDue", "netPaid", "balance"]}
        columns={cols}
        data={invoices.data?.data ?? NO_ROWS}
        getRowId={(i) => i.id}
        sorting={[]}
        onSortingChange={() => undefined}
        columnVisibility={columns}
        onColumnVisibilityChange={(u) => setColumns(typeof u === "function" ? u(columns) : u)}
        rowSelection={rowSelection}
        onRowSelectionChange={(u) => setSelection({ key: queryString, value: typeof u === "function" ? u(rowSelection) : u })}
        loading={invoices.isLoading || years.isLoading}
        fetching={invoices.isFetching && !invoices.isLoading}
        error={invoices.error}
        onRetry={() => void invoices.refetch()}
        meta={invoices.data?.meta}
        onPageChange={(p) => setUrl({ page: String(p) })}
        onPageSizeChange={(s) => setUrl({ size: String(s), page: "1" })}
        toolbar={
          <>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice no., student or admission no." className="h-8 pl-8" aria-label="Search invoices" />
            </div>
            <NativeSelect aria-label="Filter by status" className="h-8 w-36" value={url.status} onChange={(e) => setUrl({ status: e.target.value, page: "1" })} placeholder="Any status" options={INVOICE_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
            {can("classroom.list") && (
              <NativeSelect aria-label="Filter by class" className="h-8 w-36" value={url.grade} onChange={(e) => setUrl({ grade: e.target.value, page: "1" })} placeholder="All classes" options={(grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))} />
            )}
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear}>
                <X className="h-4 w-4" aria-hidden />
                Clear
              </Button>
            )}
          </>
        }
        bulkActions={(selected) => (
          <>
            <Button variant="outline" size="sm" onClick={() => exportRows(selected)}>
              <Download className="h-4 w-4" aria-hidden />
              Export
            </Button>
            {can("fee.update") && (
              <Button variant="outline" size="sm" loading={remind.isPending} onClick={() => remind.mutate(selected.map((i) => i.id))}>
                <BellRing className="h-4 w-4" aria-hidden />
                Send reminder
              </Button>
            )}
          </>
        )}
        empty={
          filtered ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <SearchX className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium text-foreground">No invoices match</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={clear}>
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-primary" aria-hidden>
                <Receipt className="h-6 w-6" />
              </span>
              <p className="text-base font-medium text-foreground">No invoices this year yet</p>
              <p className="mt-1 max-w-sm text-sm text-secondary">Set up a fee structure, then invoice a whole class from it in one go.</p>
              {can("fee.create") && (
                <div className="mt-5 flex gap-2">
                  <Button asChild variant="outline">
                    <Link href="/finance/setup">Fee structure</Link>
                  </Button>
                  <Button onClick={() => setIssuing("bulk")}>Invoice a class</Button>
                </div>
              )}
            </div>
          )
        }
        mobileCard={(inv, sel) => (
          <div className="flex items-start gap-3">
            <div className="pt-1">
              <CardCheckbox checked={sel.selected} onChange={sel.toggle} label={`Select ${inv.number}`} />
            </div>
            <Link href={`/finance/invoices/${inv.id}`} className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{inv.student.name}</span>
              <span className="block truncate text-xs text-secondary">
                {inv.title} · due {formatDate(inv.dueDate, "d MMM")}
              </span>
              <span className="block font-mono text-xs text-muted-foreground">{inv.number}</span>
            </Link>
            <div className="text-right">
              <span className="block font-medium tabular-nums text-foreground">{npr(inv.balance)}</span>
              <Badge variant={statusBadgeVariant(inv.status)}>{humanize(inv.status)}</Badge>
            </div>
          </div>
        )}
      />

      {paying && <PaymentDialog invoice={paying} onClose={() => setPaying(null)} />}
      {issuing === "one" && (
        <CreateInvoiceDialog years={years.data ?? []} onClose={() => setIssuing(null)} onCreated={() => void qc.invalidateQueries({ queryKey: ["invoices", schoolId] })} />
      )}
      {issuing === "bulk" && (
        <BulkGenerateDialog years={years.data ?? []} grades={grades.data ?? []} onClose={() => setIssuing(null)} onGenerated={() => void qc.invalidateQueries({ queryKey: ["invoices", schoolId] })} />
      )}
    </div>
  );
}
