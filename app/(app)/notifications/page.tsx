"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, Check, CheckCheck } from "lucide-react";
import { commsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative } from "@/lib/dates";
import type { AppNotification } from "@/lib/types";
import { useInvalidateUnread } from "@/lib/unread";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PageHeader,
  PaginationBar,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

// Which portal page each family notification opens (?child= picks the student for guardians).
const PORTAL_PAGE: Record<string, string> = {
  "assignment.created": "homework",
  "submission.graded": "homework",
  "submission.returned": "homework",
  "exam.published": "results",
  "student.absent": "attendance",
  "invoice.issued": "fees",
  "invoice.reminder": "fees",
  "payment.received": "fees",
};
const LINK_LABEL: Record<string, string> = { homework: "Open homework", results: "See results", attendance: "See attendance", fees: "See fees" };

function linkFor(n: AppNotification): { href: string; label: string } | null {
  if (n.type === "message.sent" && n.data?.threadId) return { href: `/messages?thread=${n.data.threadId}`, label: "Open conversation" };
  // Teachers: a hand-in opens the homework's grading page.
  if (n.type === "submission.received" && n.data?.assignmentId) return { href: `/assignments/${n.data.assignmentId}`, label: "Open hand-ins" };
  if (n.type === "absence.requested") return { href: "/attendance?tab=requests", label: "Answer it" };
  if (n.type === "absence.decided") return { href: "/dashboard", label: "Open portal" };
  const page = PORTAL_PAGE[n.type];
  return page && n.data?.studentId ? { href: `/my/${page}?child=${n.data.studentId}`, label: LINK_LABEL[page]! } : null;
}

/** Dates are written into the text as 2026-12-07; show them in the reader's calendar (AD or BS). */
const localDates = (text: string) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => formatDate(d));

export default function NotificationsPage() {
  return (
    <RequirePermission permission="school.read">
      <NotificationsContent />
    </RequirePermission>
  );
}

function NotificationsContent() {
  const { schoolId, rolesInSchool } = useAuth();
  const qc = useQueryClient();
  const invalidateUnread = useInvalidateUnread();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const isGuardian = rolesInSchool.includes("GUARDIAN");

  const list = useQuery({
    queryKey: ["notifications", schoolId, page, unreadOnly],
    queryFn: () => commsApi.listNotifications({ page, pageSize: 20, ...(unreadOnly && { unread: true }) }),
  });

  const prefs = useQuery({
    queryKey: ["notification-prefs", schoolId],
    enabled: isGuardian,
    retry: false,
    queryFn: () => commsApi.getNotificationPreferences(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => commsApi.markNotificationRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications", schoolId] });
      invalidateUnread();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const markAll = useMutation({
    mutationFn: () => commsApi.markAllNotificationsRead(),
    onSuccess: (res) => {
      toast.success(`Marked ${res.updated} notification(s) as read`);
      qc.invalidateQueries({ queryKey: ["notifications", schoolId] });
      invalidateUnread();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updatePrefs = useMutation({
    mutationFn: (patch: { notifyEmail?: boolean; notifyInApp?: boolean }) =>
      commsApi.updateNotificationPreferences(patch),
    onSuccess: () => {
      toast.success("Preferences updated");
      qc.invalidateQueries({ queryKey: ["notification-prefs", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Absences, results, homework and payments, as they happen."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={unreadOnly ? "primary" : "outline"}
              onClick={() => {
                setUnreadOnly((v) => !v);
                setPage(1);
              }}
            >
              {unreadOnly ? "Unread only" : "All"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!list.data?.meta?.unread}
              loading={markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          </div>
        }
      />

      {isGuardian && prefs.data && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Guardian delivery preferences</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Control how you receive absence, exam, and billing alerts ({prefs.data.email ?? "no email on guardian record"}).
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.data.notifyInApp}
                onChange={(e) => updatePrefs.mutate({ notifyInApp: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              In-app notifications
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.data.notifyEmail}
                onChange={(e) => updatePrefs.mutate({ notifyEmail: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              Email notifications
            </label>
          </CardContent>
        </Card>
      )}

      {list.isLoading ? (
        <div className="h-56 rounded-lg border border-border bg-surface animate-pulse" />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !list.data?.data.length ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={unreadOnly ? "No unread notifications" : "Your inbox is empty"}
          description="Notifications triggered by school events will appear here."
        />
      ) : (
        <Card>
          <div className="divide-y divide-border">
            {list.data.data.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 px-5 py-4 ${!n.readAt ? "bg-primary-soft/30" : ""}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{n.title}</span>
                    {!n.readAt && <Badge variant="primary">New</Badge>}
                    <span className="text-xs text-muted-foreground">{formatRelative(n.createdAt)}</span>
                  </div>
                  <p className="text-sm text-secondary">{localDates(n.body)}</p>
                  {linkFor(n) && (
                    <Link
                      href={linkFor(n)!.href}
                      onClick={() => !n.readAt && markRead.mutate(n.id)}
                      className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline sm:min-h-0"
                    >
                      {linkFor(n)!.label}
                    </Link>
                  )}
                </div>
                {!n.readAt && (
                  <Button size="xs" variant="outline" onClick={() => markRead.mutate(n.id)}>
                    <Check className="h-3.5 w-3.5" />
                    Read
                  </Button>
                )}
              </div>
            ))}
          </div>
          <PaginationBar meta={list.data.meta} onPageChange={setPage} />
        </Card>
      )}
    </div>
  );
}
