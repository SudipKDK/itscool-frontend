"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { platformApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
  PageHeader,
  StatCard,
  statusBadgeVariant,
} from "@/components/ui";
import { PlanPanel } from "@/features/platform/PlanPanel";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { humanize } from "@/lib/utils";

export default function PlatformSchoolDetailPage() {
  return (
    <RequirePermission superAdminOnly>
      <PlatformSchoolDetailContent />
    </RequirePermission>
  );
}

function PlatformSchoolDetailContent() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { reload } = useAuth();

  const school = useQuery({
    queryKey: ["platform-school", id],
    queryFn: () => platformApi.getSchool(id),
  });

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [removeAdminTarget, setRemoveAdminTarget] = useState<{ id: string; email: string } | null>(null);

  const refresh = async () => {
    qc.invalidateQueries({ queryKey: ["platform-school", id] });
    qc.invalidateQueries({ queryKey: ["platform-schools"] });
    await reload();
  };

  const suspend = useMutation({
    mutationFn: () => platformApi.suspendSchool(id, suspendReason),
    onSuccess: async () => {
      toast.success("School suspended");
      setSuspendOpen(false);
      setSuspendReason("");
      await refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const restore = useMutation({
    mutationFn: () => platformApi.restoreSchool(id),
    onSuccess: async () => {
      toast.success("School restored");
      setRestoreOpen(false);
      await refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addAdmin = useMutation({
    mutationFn: () => platformApi.addAdmin(id, adminEmail),
    onSuccess: async () => {
      toast.success("School admin added");
      setAdminEmail("");
      await refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeAdmin = useMutation({
    mutationFn: (userId: string) => platformApi.removeAdmin(id, userId),
    onSuccess: async () => {
      toast.success("School admin removed");
      setRemoveAdminTarget(null);
      await refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (school.isLoading) return <div className="h-64 rounded-lg border border-border bg-surface animate-pulse" />;
  if (school.error || !school.data) {
    return <ErrorState error={school.error ?? "School not found"} onRetry={() => void school.refetch()} />;
  }

  const s = school.data;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link href="/platform/schools" className="hover:text-primary">← All schools</Link>}
        title={
          <span className="flex items-center gap-2.5 flex-wrap">
            <span>{s.name}</span>
            <Badge variant={statusBadgeVariant(s.status)}>{humanize(s.status)}</Badge>
          </span>
        }
        subtitle={`Created ${formatDate(s.createdAt)}${s.currentYear ? ` · Current year: ${s.currentYear}` : ""}`}
        actions={
          s.status === "ACTIVE" ? (
            <Button size="sm" variant="danger-outline" onClick={() => setSuspendOpen(true)}>
              <Ban className="h-4 w-4" />
              Suspend school
            </Button>
          ) : (
            <Button size="sm" onClick={() => setRestoreOpen(true)}>
              <CheckCircle2 className="h-4 w-4" />
              Restore school
            </Button>
          )
        }
      />

      {s.status === "SUSPENDED" && (
        <AlertBanner tone="danger" title={`Suspended on ${formatDate(s.suspendedAt)}`}>
          Reason: {s.suspendedReason ?? "No reason provided"}
        </AlertBanner>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Active students" value={s.students} />
        <StatCard label="Active teachers" value={s.teachers} />
        <StatCard label="Role grants" value={s.roleGrants} />
        <StatCard label="Last activity" value={formatDate(s.lastActivityAt)} />
      </div>

      <PlanPanel key={s.subscription?.updatedAt ?? "none"} school={s} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>School admins ({s.admins.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addAdmin.mutate();
              }}
              className="flex items-end gap-2"
            >
              <FormField label="Grant SCHOOL_ADMIN by email" className="flex-1">
                <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@school.edu" required />
              </FormField>
              <Button type="submit" size="sm" loading={addAdmin.isPending}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>

            <div className="divide-y divide-border">
              {s.admins.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-foreground">{a.email}</span>
                  <Button
                    aria-label={`Remove ${a.email}`}
                    size="xs"
                    variant="ghost"
                    className="text-danger hover:bg-danger-soft"
                    onClick={() => setRemoveAdminTarget(a)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent school activity</CardTitle>
          </CardHeader>
          <CardContent>
            {s.recentActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">No recent activity.</p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {s.recentActivity.map((act, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <Badge variant="neutral" className="font-mono text-2xs mr-2">
                        {act.action}
                      </Badge>
                      <span className="text-secondary">{act.entityType}</span>
                      {act.actor?.email && <span className="text-muted-foreground"> · {act.actor.email}</span>}
                    </div>
                    <span className="tabular-nums text-muted-foreground whitespace-nowrap">
                      {formatDateTime(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Suspend {s.name}?</DialogTitle>
            <DialogDescription>
              All school members immediately lose access to school routes until restored.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              suspend.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Reason" required>
              <Input value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} minLength={3} placeholder="Billing overdue / Policy review" required />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSuspendOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={suspend.isPending}>
                Suspend school
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={restoreOpen}
        onOpenChange={setRestoreOpen}
        title={`Restore ${s.name}?`}
        description="Members will immediately regain access according to their roles."
        confirmLabel="Restore school"
        variant="primary"
        loading={restore.isPending}
        onConfirm={() => restore.mutate()}
      />

      <ConfirmDialog
        open={!!removeAdminTarget}
        onOpenChange={(o) => !o && setRemoveAdminTarget(null)}
        title={`Remove admin ${removeAdminTarget?.email ?? ""}?`}
        description="The last school admin cannot be removed."
        confirmLabel="Remove admin"
        loading={removeAdmin.isPending}
        onConfirm={() => removeAdminTarget && removeAdmin.mutate(removeAdminTarget.id)}
      />
    </div>
  );
}
