"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Ban, BellRing, CreditCard, Download, PlusCircle, Receipt, RotateCcw } from "lucide-react";
import { financeApi, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { npr } from "@/lib/money";
import type { InvoiceDetail } from "@/lib/types";
import { cn, humanize } from "@/lib/utils";
import { AlertBanner, Badge, Button, ErrorState, StatusPage, statusBadgeVariant } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";
import { AdjustmentDialog, RefundDialog, VoidDialog } from "./InvoiceDialogs";
import { PaymentDialog } from "./PaymentDialog";

type Line = { key: string; date: string; text: string; detail?: string; charge: number; credit: number; payment?: InvoiceDetail["payments"][number] };

/** Every money movement on the invoice, oldest first, the way a statement reads. */
function ledger(inv: InvoiceDetail): (Line & { balance: number })[] {
  const lines: Line[] = [
    ...inv.items.map((i) => ({ key: `i-${i.id}`, date: inv.issuedAt, text: i.description, detail: i.category?.name, charge: i.amount, credit: 0 })),
    ...inv.adjustmentRows.map((a) => ({
      key: `a-${a.id}`,
      date: a.createdAt,
      text: humanize(a.kind),
      detail: a.reason,
      charge: Math.max(a.amount, 0),
      credit: Math.max(-a.amount, 0),
    })),
    ...inv.payments.map((p) => ({
      key: `p-${p.id}`,
      date: p.receivedAt,
      text: `Payment, ${humanize(p.method).toLowerCase()}`,
      detail: [p.receiptNumber, p.reference, p.note].filter(Boolean).join(" · "),
      charge: 0,
      credit: p.amount,
      payment: p,
    })),
    ...inv.payments.flatMap((p) => p.refunds.map((r) => ({ key: `r-${r.id}`, date: r.refundedAt, text: "Refund", detail: `${p.receiptNumber} · ${r.reason}`, charge: r.amount, credit: 0 }))),
  ];
  let balance = 0;
  // By day, not timestamp: payments carry a date only (midnight), so on the issue day they'd sort before
  // the charge. Within a day the order is items, adjustments, payments, refunds.
  return lines
    .map((l, i) => ({ l, i }))
    .sort((a, b) => a.l.date.slice(0, 10).localeCompare(b.l.date.slice(0, 10)) || a.i - b.i)
    .map(({ l }) => ({ ...l, balance: (balance += l.charge - l.credit) }));
}

export function InvoiceView() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<null | "pay" | "adjust" | "void">(null);
  const [refunding, setRefunding] = useState<InvoiceDetail["payments"][number] | null>(null);
  const invoice = useQuery({ queryKey: ["invoice", schoolId, id], queryFn: () => financeApi.getInvoice(id) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["invoice", schoolId, id] });
    void qc.invalidateQueries({ queryKey: ["invoices", schoolId] });
    void qc.invalidateQueries({ queryKey: ["fee-dues", schoolId] });
  };
  const remind = useMutation({
    mutationFn: () => financeApi.sendReminders({ invoiceIds: [id] }),
    onSuccess: (r) => toast.success(r.sent ? "Reminder sent to the family" : "Nothing to remind: this invoice is settled"),
    onError: (err: Error) => toast.error(err.message),
  });
  const receipt = (p: InvoiceDetail["payments"][number]) => void financeApi.downloadReceipt(p.id, p.receiptNumber).catch((e: Error) => toast.error(e.message));

  if (invoice.isLoading) return <div className="h-96 animate-pulse rounded-md bg-muted" aria-busy="true" aria-label="Loading invoice" />;
  if (invoice.error instanceof ApiError && invoice.error.status === 404) {
    return (
      <StatusPage
        code="404"
        icon={<Receipt className="h-6 w-6" />}
        title="Invoice not found"
        description="Check the invoice number, or find it from the fees list."
        actions={
          <Button asChild variant="outline">
            <Link href="/finance">Back to fees</Link>
          </Button>
        }
      />
    );
  }
  if (invoice.error || !invoice.data) return <ErrorState error={invoice.error ?? "Could not load the invoice"} onRetry={() => void invoice.refetch()} />;

  const inv = invoice.data;
  const isVoid = !!inv.voidedAt;
  const lines = ledger(inv);
  const paidShare = inv.totalDue > 0 ? Math.min(100, (inv.netPaid / inv.totalDue) * 100) : 0;

  return (
    <div className="space-y-6">
      <Link href="/finance" className="inline-flex items-center gap-1.5 rounded-md text-sm text-secondary hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Fees
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-medium text-foreground">{inv.title}</h1>
            <Badge variant={statusBadgeVariant(inv.status)}>{humanize(inv.status)}</Badge>
          </div>
          <p className="mt-1 text-sm text-secondary">
            <span className="font-mono">{inv.number}</span> ·{" "}
            <Link href={`/students/${inv.student.id}?tab=fees`} className="font-medium text-foreground hover:text-primary">
              {inv.student.name}
            </Link>
            {inv.student.className && ` · ${inv.student.className}`} · {inv.academicYear.name}
          </p>
        </div>
        {!isVoid && (
          <div className="flex flex-wrap gap-2">
            {can("fee.update") && inv.balance > 0 && (
              <Button variant="outline" onClick={() => remind.mutate()} loading={remind.isPending}>
                <BellRing className="h-4 w-4" aria-hidden />
                Remind family
              </Button>
            )}
            {can("fee.update") && (
              <Button variant="outline" onClick={() => setDialog("adjust")}>
                <PlusCircle className="h-4 w-4" aria-hidden />
                Adjust
              </Button>
            )}
            {can("fee.update") && inv.netPaid === 0 && (
              <Button variant="danger-outline" onClick={() => setDialog("void")}>
                <Ban className="h-4 w-4" aria-hidden />
                Void
              </Button>
            )}
            {can("fee.collect") && inv.balance > 0 && (
              <Button onClick={() => setDialog("pay")}>
                <CreditCard className="h-4 w-4" aria-hidden />
                Record payment
              </Button>
            )}
          </div>
        )}
      </header>

      {isVoid && (
        <AlertBanner tone="danger" title={`Voided on ${formatDate(inv.voidedAt, "d MMM yyyy")}`}>
          {inv.voidReason ?? "No reason recorded"}. A void invoice is kept for the record but nothing is owed on it.
        </AlertBanner>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-label="Balance" className="min-w-0 rounded-lg border border-border bg-surface p-5 shadow-2xs lg:order-last">
          <p className="text-xs text-muted-foreground">Balance due</p>
          <p className={cn("mt-1 text-3xl font-medium tabular-nums", inv.balance > 0 ? (inv.status === "OVERDUE" ? "text-danger" : "text-foreground") : "text-success")}>{npr(inv.balance)}</p>
          <p className="mt-1 text-sm text-secondary">
            {isVoid ? "Void" : inv.balance === 0 ? "Paid in full" : `Due ${formatDate(inv.dueDate, "d MMMM yyyy")}`}
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Share paid" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(paidShare)}>
            <div className="h-full rounded-full bg-success" style={{ width: `${paidShare}%` }} />
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Charges" value={npr(inv.charges)} />
            {inv.adjustments !== 0 && <Row label="Adjustments" value={npr(inv.adjustments)} />}
            <Row label="Total" value={npr(inv.totalDue)} strong />
            <Row label="Paid" value={npr(inv.paid)} />
            {inv.refunded > 0 && <Row label="Refunded" value={`−${npr(inv.refunded)}`} />}
          </dl>
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            Issued {formatDate(inv.issuedAt, "d MMM yyyy")} · due {formatDate(inv.dueDate, "d MMM yyyy")}
          </p>
        </section>

        <Panel title="Statement" description="Everything charged and paid on this invoice" className="min-w-0 lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Statement for invoice {inv.number}</caption>
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="h-10 px-5 text-left font-medium">Date</th>
                  <th scope="col" className="h-10 px-3 text-left font-medium">Details</th>
                  <th scope="col" className="hidden h-10 px-3 text-right font-medium sm:table-cell">Charge</th>
                  <th scope="col" className="hidden h-10 px-3 text-right font-medium sm:table-cell">Paid</th>
                  <th scope="col" className="h-10 px-5 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.map((l) => {
                  const p = l.payment;
                  const refundable = p ? p.amount - p.refunded : 0;
                  return (
                    <tr key={l.key} className="align-top">
                      <td className="whitespace-nowrap px-5 py-3 tabular-nums text-secondary">
                        <span className="sm:hidden">{formatDate(l.date, "d MMM")}</span>
                        <span className="hidden sm:inline">{formatDate(l.date, "d MMM yyyy")}</span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-foreground">{l.text}</p>
                        {l.detail && <p className="text-xs text-muted-foreground">{l.detail}</p>}
                        <p className={cn("text-sm tabular-nums sm:hidden", l.credit ? "text-success" : "text-secondary")}>{l.credit ? `−${npr(l.credit)}` : `+${npr(l.charge)}`}</p>
                        {p && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <Button size="xs" variant="outline" onClick={() => receipt(p)}>
                              <Download className="h-3 w-3" aria-hidden />
                              Receipt
                            </Button>
                            {can("fee.refund") && refundable > 0 && (
                              <Button size="xs" variant="ghost" onClick={() => setRefunding(p)}>
                                <RotateCcw className="h-3 w-3" aria-hidden />
                                Refund
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-right tabular-nums sm:table-cell">{l.charge ? npr(l.charge) : ""}</td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-right tabular-nums text-success sm:table-cell">{l.credit ? npr(l.credit) : ""}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-medium tabular-nums">{npr(l.balance)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {dialog === "pay" && <PaymentDialog invoice={inv} onClose={() => setDialog(null)} />}
      {dialog === "adjust" && <AdjustmentDialog invoiceId={inv.id} onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === "void" && <VoidDialog invoiceId={inv.id} onClose={() => setDialog(null)} onVoided={refresh} />}
      {refunding && <RefundDialog payment={refunding} onClose={() => setRefunding(null)} onRefunded={refresh} />}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "border-t border-border pt-2 font-medium")}>
      <dt className={strong ? "text-foreground" : "text-secondary"}>{label}</dt>
      <dd className="tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
