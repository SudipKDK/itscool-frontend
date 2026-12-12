"use client";

import { humanize } from "@/lib/utils";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Receipt } from "lucide-react";
import { financeApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { npr } from "@/lib/money";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  StatCard,
  statusBadgeVariant,
} from "@/components/ui";

export function FeeStatementPanel({ studentId }: { studentId: string }) {
  const { schoolId, can } = useAuth();
  const isStaff = can("fee.list");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student-finance", schoolId, studentId],
    queryFn: () => studentsApi.finance(studentId),
  });

  if (isLoading) return <div className="h-44 rounded-lg border border-border bg-surface animate-pulse" />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Total billed" value={npr(data.totalDue)} />
        <StatCard label="Net paid" value={npr(data.netPaid)} tone="success" />
        <StatCard label="Balance due" value={npr(data.balance)} tone={data.balance > 0 ? "warning" : "default"} />
        <StatCard label="Overdue" value={npr(data.overdue)} tone={data.overdue > 0 ? "danger" : "default"} />
      </div>

      {data.invoices.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" />}
          title="No invoices issued"
          description="Fee invoices for this student will appear here."
        />
      ) : (
        <div className="space-y-3">
          {data.invoices.map((inv) => (
            <Card key={inv.id}>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="tabular-nums">{inv.number}</CardTitle>
                    <span className="text-sm font-medium text-foreground">· {inv.title}</span>
                    <Badge variant={statusBadgeVariant(inv.status)}>{humanize(inv.status)}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {inv.academicYear.name} · Issued {formatDate(inv.issuedAt)} · Due {formatDate(inv.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-medium">{npr(inv.balance)} due</div>
                    <div className="text-2xs text-muted-foreground">of {npr(inv.totalDue)}</div>
                  </div>
                  {isStaff && (
                    <Button asChild size="xs" variant="outline">
                      <Link href={`/finance/invoices/${inv.id}`}>Manage</Link>
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="divide-y divide-border text-xs">
                  {inv.items.map((item) => (
                    <div key={item.id} className="flex justify-between py-1.5">
                      <span className="text-secondary">{item.description}</span>
                      <span className="font-medium tabular-nums">{npr(item.amount)}</span>
                    </div>
                  ))}
                  {inv.adjustmentRows.map((adj) => (
                    <div key={adj.id} className="flex justify-between py-1.5 text-info">
                      <span>
                        {humanize(adj.kind)}: {adj.reason}
                      </span>
                      <span className="font-medium tabular-nums">{npr(adj.amount)}</span>
                    </div>
                  ))}
                </div>

                {inv.payments.length > 0 && (
                  <div className="rounded-lg border border-border bg-canvas p-3 space-y-2">
                    <div className="text-xs text-muted-foreground">Payments</div>
                    {inv.payments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono font-medium text-foreground">{p.receiptNumber}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            · {formatDate(p.receivedAt)} · {humanize(p.method)}
                            {p.refunded > 0 ? ` · Refunded ${npr(p.refunded)}` : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-success tabular-nums">{npr(p.amount)}</span>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              void financeApi
                                .downloadReceipt(p.id, p.receiptNumber)
                                .catch((e: Error) => toast.error(e.message))
                            }
                          >
                            <Download className="h-3 w-3" />
                            Receipt
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
