"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, CheckCircle2, Download } from "lucide-react";
import { academicApi, financeApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDate, todayIso } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { npr, nprWhole } from "@/lib/money";
import type { OutstandingReport } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn, humanize } from "@/lib/utils";
import { BarSeriesChart, Button, ConfirmDialog, ErrorState, HorizontalBarList, Input, NativeSelect, StatCard, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { CardCheckbox, DataTable, columnHelper, selectColumn, type RowSelectionState } from "@/components/data-table/DataTable";
import { Panel } from "@/features/dashboard/admin/panels";

const DEFAULTS = { tab: "dues", grade: "", overdue: "", page: "1", size: "50", period: "month", from: "", to: "" };
type Due = OutstandingReport["students"][number];
const h = columnHelper<Due>();

const dueColumns = h.columns([
  selectColumn<Due>((d) => d.student.name),
  h.accessor((d) => d.student.name, {
    id: "student",
    header: "Student",
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => (
      <div>
        <Link href={`/students/${row.original.student.id}?tab=fees`} className="font-medium text-foreground hover:text-primary">
          {row.original.student.name}
        </Link>
        <span className="block text-xs text-muted-foreground">
          {row.original.student.className ?? "Not enrolled"}
          {row.original.student.admissionNumber && ` · ${row.original.student.admissionNumber}`}
        </span>
      </div>
    ),
  }),
  h.accessor("invoices", { header: "Invoices", enableSorting: false, cell: (c) => <span className="tabular-nums text-secondary">{c.getValue()}</span> }),
  h.accessor("totalDue", { header: "Billed", enableSorting: false, cell: (c) => <span className="block text-right tabular-nums text-secondary">{npr(c.getValue())}</span> }),
  h.accessor("netPaid", { header: "Paid", enableSorting: false, cell: (c) => <span className="block text-right tabular-nums text-secondary">{npr(c.getValue())}</span> }),
  h.accessor("overdue", {
    header: "Overdue",
    enableSorting: false,
    cell: (c) => <span className={cn("block text-right tabular-nums", c.getValue() > 0 ? "text-danger" : "text-muted-foreground")}>{npr(c.getValue())}</span>,
  }),
  h.accessor("balance", { header: "Balance", enableSorting: false, enableHiding: false, cell: (c) => <span className="block text-right font-medium tabular-nums">{npr(c.getValue())}</span> }),
]);

export function FeeReports() {
  const [url, setUrl] = useUrlState(DEFAULTS);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-medium text-foreground">Dues and collections</h1>
        <p className="mt-1 text-sm text-secondary">Who still owes, and what came in.</p>
      </header>
      <Tabs value={url.tab} onValueChange={(v) => setUrl({ tab: v })}>
        <TabsList>
          <TabsTrigger value="dues">Dues</TabsTrigger>
          <TabsTrigger value="collections">Collections</TabsTrigger>
        </TabsList>
        <TabsContent value="dues">
          <Dues url={url} setUrl={setUrl} />
        </TabsContent>
        <TabsContent value="collections">
          <Collections url={url} setUrl={setUrl} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

type UrlProps = { url: typeof DEFAULTS; setUrl: (p: Partial<typeof DEFAULTS>) => void };

function Dues({ url, setUrl }: UrlProps) {
  const { schoolId, can } = useAuth();
  const years = useQuery({ queryKey: ["academic-years", schoolId], enabled: can("academicYear.list"), queryFn: () => academicApi.listYears() });
  const year = years.data?.find((y) => y.isCurrent);
  const grades = useQuery({ queryKey: ["grades", schoolId], enabled: can("classroom.list"), queryFn: () => academicApi.listGrades() });
  const report = useQuery({ queryKey: ["fee-dues", schoolId, year?.id, url.grade], enabled: !!year, queryFn: () => financeApi.outstandingReport(year!.id, url.grade || undefined) });
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [confirmAll, setConfirmAll] = useState(false);

  const all = report.data?.students ?? [];
  const rows = url.overdue ? all.filter((s) => s.overdue > 0) : all;
  // The report is one list; page it here so a long one stays light.
  const pageSize = [20, 50, 100].includes(Number(url.size)) ? Number(url.size) : 50;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(Math.max(1, Number(url.page) || 1), totalPages);
  const shown = rows.slice((page - 1) * pageSize, page * pageSize);
  const overdueStudents = all.filter((s) => s.overdue > 0);

  const remind = useMutation({
    mutationFn: (studentIds: string[]) => financeApi.sendReminders({ studentIds }),
    onSuccess: (r) => {
      toast.success(r.sent ? `Reminders sent for ${formatNumber(r.sent)} unpaid ${r.sent === 1 ? "invoice" : "invoices"}. Families get one per invoice per day.` : "Nothing to remind");
      setSelection({});
      setConfirmAll(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const exportCsv = (list: Due[]) =>
    downloadCsv(
      `fee-dues-${todayIso()}.csv`,
      toCsv(list, [
        { header: "Student", value: (d) => d.student.name },
        { header: "Admission number", value: (d) => d.student.admissionNumber },
        { header: "Class", value: (d) => d.student.className },
        { header: "Invoices", value: (d) => d.invoices },
        { header: "Billed (Rs)", value: (d) => (d.totalDue / 100).toFixed(2) },
        { header: "Paid (Rs)", value: (d) => (d.netPaid / 100).toFixed(2) },
        { header: "Overdue (Rs)", value: (d) => (d.overdue / 100).toFixed(2) },
        { header: "Balance (Rs)", value: (d) => (d.balance / 100).toFixed(2) },
      ])
    );

  return (
    <div className="space-y-6">
      <section aria-label="Dues at a glance" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Outstanding" loading={report.isLoading} value={report.data ? nprWhole(report.data.outstanding) : "—"} hint={`${formatNumber(all.length)} students owe`} />
        <StatCard label="Overdue" loading={report.isLoading} value={report.data ? nprWhole(report.data.overdue) : "—"} tone={report.data?.overdue ? "danger" : "default"} hint={`${formatNumber(overdueStudents.length)} students past the due date`} />
        <StatCard label="Billed this year" loading={report.isLoading} value={report.data ? nprWhole(report.data.billed) : "—"} />
        <StatCard
          label="Collected this year"
          loading={report.isLoading}
          value={report.data ? nprWhole(report.data.collected) : "—"}
          hint={report.data?.billed ? `${Math.round((report.data.collected / report.data.billed) * 100)}% of billed` : undefined}
        />
      </section>

      <DataTable
        caption="Students with fees due"
        numericColumns={["invoices", "totalDue", "netPaid", "overdue", "balance"]}
        columns={dueColumns}
        data={shown}
        getRowId={(d) => d.student.id}
        sorting={[]}
        onSortingChange={() => undefined}
        columnVisibility={{}}
        onColumnVisibilityChange={() => undefined}
        rowSelection={selection}
        onRowSelectionChange={(u) => setSelection(typeof u === "function" ? u(selection) : u)}
        loading={report.isLoading || years.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        meta={{ page, pageSize, total: rows.length, totalPages }}
        onPageChange={(p) => setUrl({ page: String(p) })}
        onPageSizeChange={(s) => setUrl({ size: String(s), page: "1" })}
        toolbar={
          <>
            {can("classroom.list") && (
              <NativeSelect aria-label="Filter by class" className="h-8 w-36" value={url.grade} onChange={(e) => setUrl({ grade: e.target.value, page: "1" })} placeholder="All classes" options={(grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))} />
            )}
            <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 text-sm text-secondary">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={!!url.overdue} onChange={(e) => setUrl({ overdue: e.target.checked ? "1" : "", page: "1" })} />
              Overdue only
            </label>
            <span className="flex-1" />
            {rows.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => exportCsv(rows)}>
                <Download className="h-4 w-4" aria-hidden />
                Export
              </Button>
            )}
            {can("fee.update") && overdueStudents.length > 0 && (
              <Button size="sm" onClick={() => setConfirmAll(true)}>
                <BellRing className="h-4 w-4" aria-hidden />
                Remind all overdue
              </Button>
            )}
          </>
        }
        bulkActions={(selected) =>
          can("fee.update") && (
            <Button variant="outline" size="sm" loading={remind.isPending && !confirmAll} onClick={() => remind.mutate(selected.map((d) => d.student.id))}>
              <BellRing className="h-4 w-4" aria-hidden />
              Remind {formatNumber(selected.length)} {selected.length === 1 ? "family" : "families"}
            </Button>
          )
        }
        empty={
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <CheckCircle2 className="mb-3 h-8 w-8 text-success" aria-hidden />
            <p className="text-sm font-medium text-foreground">{url.overdue ? "Nothing is overdue" : "Nobody owes anything"}</p>
            <p className="mt-1 text-sm text-secondary">{url.grade ? "In this class, " : ""}every invoice this year is paid{url.overdue ? " or not yet due" : ""}.</p>
          </div>
        }
        mobileCard={(d, sel) => (
          <div className="flex items-start gap-3">
            <div className="pt-1">
              <CardCheckbox checked={sel.selected} onChange={sel.toggle} label={`Select ${d.student.name}`} />
            </div>
            <Link href={`/students/${d.student.id}?tab=fees`} className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{d.student.name}</span>
              <span className="block truncate text-xs text-secondary">{d.student.className ?? "Not enrolled"}</span>
            </Link>
            <div className="text-right">
              <span className="block font-medium tabular-nums text-foreground">{npr(d.balance)}</span>
              {d.overdue > 0 && <span className="block text-xs tabular-nums text-danger">{npr(d.overdue)} overdue</span>}
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={`Remind ${formatNumber(overdueStudents.length)} families?`}
        description={`Each family with an overdue balance gets a reminder for every unpaid invoice, in the app and by email where they've asked for it. Sending again today won't send duplicates.`}
        confirmLabel="Send reminders"
        variant="primary"
        loading={remind.isPending}
        onConfirm={() => remind.mutate(overdueStudents.map((d) => d.student.id))}
      />
    </div>
  );
}

const PERIODS = [
  { value: "month", label: "This month" },
  { value: "last", label: "Last month" },
  { value: "30", label: "Last 30 days" },
  { value: "custom", label: "Custom range" },
];

function periodRange(url: typeof DEFAULTS): [string, string] {
  const today = todayIso();
  const now = new Date();
  if (url.period === "last") {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return [formatDate(first, "yyyy-MM-dd"), formatDate(last, "yyyy-MM-dd")];
  }
  if (url.period === "30") return [formatDate(new Date(Date.now() - 29 * 86_400_000), "yyyy-MM-dd"), today];
  if (url.period === "custom" && url.from && url.to) return [url.from, url.to];
  return [`${today.slice(0, 8)}01`, today];
}

/** One bar per day of the period (up to ~3 months), zero where nothing came in, so it reads as a timeline. */
function everyDay(from: string, to: string, days: { date: string; received: number; refunded: number; count: number }[]) {
  const byDate = new Map(days.map((x) => [x.date.slice(0, 10), x]));
  const out: { label: string; value: number; subLabel: string }[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if ((end.getTime() - d.getTime()) / 86_400_000 > 92) return days.map((x) => ({ label: formatDate(x.date, "d MMM"), value: x.received - x.refunded, subLabel: `${x.count} payments` }));
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const x = byDate.get(key);
    out.push({ label: String(d.getUTCDate()), value: x ? x.received - x.refunded : 0, subLabel: `${x?.count ?? 0} payments` });
  }
  return out;
}

function Collections({ url, setUrl }: UrlProps) {
  const { schoolId } = useAuth();
  const [from, to] = periodRange(url);
  const report = useQuery({ queryKey: ["fee-collection", schoolId, from, to], enabled: from <= to, queryFn: () => financeApi.collectionReport(from, to) });
  const d = report.data;
  const methods = Object.entries(d?.byMethod ?? {}).sort((a, b) => b[1] - a[1]);
  const maxMethod = Math.max(1, ...methods.map(([, v]) => v));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="space-y-1 sm:w-44">
          <span className="block text-xs font-medium text-foreground">Period</span>
          <NativeSelect value={url.period} onChange={(e) => setUrl({ period: e.target.value })} options={PERIODS} />
        </label>
        {url.period === "custom" && (
          <div className="flex items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-foreground">From</span>
              <Input type="date" value={from} max={to} onChange={(e) => setUrl({ from: e.target.value, to })} />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-medium text-foreground">To</span>
              <Input type="date" value={to} min={from} max={todayIso()} onChange={(e) => setUrl({ to: e.target.value, from })} />
            </label>
          </div>
        )}
        <span className="flex-1" />
        {d && d.days.length > 0 && (
          <Button
            variant="outline"
            onClick={() =>
              downloadCsv(
                `collections-${from}-to-${to}.csv`,
                toCsv(d.days, [
                  { header: "Date", value: (x) => x.date },
                  { header: "Payments", value: (x) => x.count },
                  { header: "Received (Rs)", value: (x) => (x.received / 100).toFixed(2) },
                  { header: "Refunded (Rs)", value: (x) => (x.refunded / 100).toFixed(2) },
                  { header: "Net (Rs)", value: (x) => ((x.received - x.refunded) / 100).toFixed(2) },
                ])
              )
            }
          >
            <Download className="h-4 w-4" aria-hidden />
            Export CSV
          </Button>
        )}
      </div>

      {report.error ? (
        <ErrorState error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <>
          <section aria-label="Collections at a glance" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Net collected" loading={report.isLoading} value={d ? nprWhole(d.net) : "—"} hint={`${formatDate(from, "d MMM")} – ${formatDate(to, "d MMM yyyy")}`} />
            <StatCard label="Received" loading={report.isLoading} value={d ? nprWhole(d.received) : "—"} />
            <StatCard label="Refunded" loading={report.isLoading} value={d ? nprWhole(d.refunded) : "—"} tone={d?.refunded ? "warning" : "default"} />
            <StatCard label="Payments" loading={report.isLoading} value={d ? formatNumber(d.payments) : "—"} hint={d?.payments ? `${npr(Math.round(d.received / d.payments))} on average` : undefined} />
          </section>
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="By day" description="Net of refunds" className="lg:col-span-2">
              <div className="p-5">
                {report.isLoading ? (
                  <div className="h-48 animate-pulse rounded-md bg-muted" />
                ) : (
                  <>
                    <BarSeriesChart data={everyDay(from, to, d?.days ?? [])} valueFormatter={nprWhole} height={200} emptyText="No payments in this period." />
                    <ul className="sr-only">
                      {(d?.days ?? []).map((x) => (
                        <li key={x.date}>
                          {formatDate(x.date, "d MMM")}: {npr(x.received - x.refunded)} from {x.count} payments
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </Panel>
            <Panel title="By method">
              <div className="p-5">
                <HorizontalBarList items={methods.map(([m, v]) => ({ label: humanize(m), value: v, max: maxMethod }))} valueFormatter={nprWhole} emptyText="No payments in this period." />
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
