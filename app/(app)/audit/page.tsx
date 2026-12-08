"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { commsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import type { AuditLog } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  PaginationBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function AuditLogPage() {
  return (
    <RequirePermission permission="audit.list">
      <AuditLogContent />
    </RequirePermission>
  );
}

function AuditLogContent() {
  const { schoolId } = useAuth();
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const logs = useQuery({
    queryKey: ["audit-logs", schoolId, page, entityType, action],
    queryFn: () =>
      commsApi.listAuditLogs({
        page,
        pageSize: 25,
        ...(entityType.trim() && { entityType: entityType.trim() }),
        ...(action.trim() && { action: action.trim() }),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        subtitle="Who changed what, and when. Entries can't be edited or deleted."
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Entity type" className="min-w-[180px]">
            <Input
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. Student, Invoice, ExamMark"
            />
          </FormField>
          <FormField label="Action" className="min-w-[200px]">
            <Input
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. attendance.correct, payment.record"
            />
          </FormField>
        </CardContent>
      </Card>

      {logs.isLoading ? (
        <TableSkeleton />
      ) : logs.error ? (
        <ErrorState error={logs.error} onRetry={() => void logs.refetch()} />
      ) : !logs.data?.data.length ? (
        <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="No audit entries found" />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>IP</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.data.data.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="tabular-nums text-xs text-secondary whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </TableCell>
                  <TableCell className="text-xs">{log.actor?.email ?? "System"}</TableCell>
                  <TableCell>
                    <Badge variant="neutral" className="font-mono text-2xs">
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-secondary">
                    <span className="font-medium text-foreground">{log.entityType}</span>{" "}
                    <span className="font-mono text-2xs">{log.entityId}</span>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{log.ipAddress ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button size="xs" variant="outline" onClick={() => setSelected(log)}>
                      Inspect
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar meta={logs.data.meta} onPageChange={setPage} />
        </Card>
      )}

      {selected && (
        <Dialog open onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent size="lg">
            <DialogHeader>
              <DialogTitle>
                {selected.action} · {selected.entityType}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-3">
                <div>
                  <span className="text-muted-foreground">Actor:</span> {selected.actor?.email ?? "System"}
                </div>
                <div>
                  <span className="text-muted-foreground">When:</span> {formatDateTime(selected.createdAt)}
                </div>
                <div>
                  <span className="text-muted-foreground">Entity ID:</span> <span className="font-mono">{selected.entityId}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">IP:</span> <span className="font-mono">{selected.ipAddress ?? "—"}</span>
                </div>
              </div>
              {selected.oldValues !== undefined && selected.oldValues !== null && (
                <div>
                  <div className="mb-1 font-medium text-muted-foreground">Old values</div>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-canvas p-3 font-mono text-2xs">
                    {JSON.stringify(selected.oldValues, null, 2)}
                  </pre>
                </div>
              )}
              {selected.newValues !== undefined && selected.newValues !== null && (
                <div>
                  <div className="mb-1 font-medium text-muted-foreground">New values</div>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-canvas p-3 font-mono text-2xs">
                    {JSON.stringify(selected.newValues, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
