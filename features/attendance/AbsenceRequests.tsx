"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarX2, Check, X } from "lucide-react";
import { attendanceApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative, todayIso } from "@/lib/dates";
import type { AbsenceRequest } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  TableSkeleton,
  Textarea,
} from "@/components/ui";

const STATUS = {
  PENDING: { label: "Waiting", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  DECLINED: { label: "Not approved", variant: "danger" },
} as const;

const span = (r: AbsenceRequest) => (r.fromDate === r.toDate ? formatDate(r.fromDate) : `${formatDate(r.fromDate)} – ${formatDate(r.toDate)}`);

/** Staff: the requests for their class (admins: all), pending first, each answered with one click. */
export function AbsenceRequestsPanel() {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["absence-requests", schoolId], queryFn: () => attendanceApi.absenceRequests() });
  const [declining, setDeclining] = useState<AbsenceRequest | null>(null);
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: ({ id, approve, note }: { id: string; approve: boolean; note?: string }) => attendanceApi.decideAbsence(id, approve, note?.trim() || null),
    onSuccess: (r) => {
      toast.success(r.status === "APPROVED" ? `Approved. ${r.student.name} shows as Excused in the register.` : "Declined. The family has been told.");
      setDeclining(null);
      setNote("");
      void qc.invalidateQueries({ queryKey: ["absence-requests", schoolId] });
      void qc.invalidateQueries({ queryKey: ["attendance-register", schoolId] }); // registers pick up the new Excused suggestion
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (list.isLoading) return <TableSkeleton rows={4} />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  const rows = [...(list.data ?? [])].sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING"));
  if (!rows.length) return <EmptyState icon={<CalendarX2 />} title="No absence requests" description="When a family tells the school their child will be away, it appears here for the class teacher." />;

  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                {r.student.name}
                {r.student.className && <span className="font-normal text-muted-foreground">{r.student.className}</span>}
                <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
              </p>
              <p className="text-sm text-foreground">{span(r)}</p>
              <p className="whitespace-pre-wrap text-sm text-secondary">{r.reason}</p>
              <p className="text-2xs text-muted-foreground">
                From {r.guardian.name} · {formatRelative(r.createdAt)}
                {r.decisionNote && ` · Your note: ${r.decisionNote}`}
              </p>
            </div>
            {r.status === "PENDING" && (
              <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="outline" onClick={() => setDeclining(r)} disabled={decide.isPending}>
                  <X className="h-4 w-4" aria-hidden />
                  Decline
                </Button>
                <Button size="sm" onClick={() => decide.mutate({ id: r.id, approve: true })} loading={decide.isPending && decide.variables?.id === r.id && decide.variables.approve}>
                  <Check className="h-4 w-4" aria-hidden />
                  Approve
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {declining && (
        <Dialog open onOpenChange={(o) => !o && !decide.isPending && setDeclining(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Decline {declining.student.name}&apos;s absence?</DialogTitle>
              <DialogDescription>The family is told. Say why, so they know what to do instead.</DialogDescription>
            </DialogHeader>
            <FormField label="Note to the family">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Exams are that week; please talk to the office." />
            </FormField>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeclining(null)} disabled={decide.isPending}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => decide.mutate({ id: declining.id, approve: false, note })} loading={decide.isPending}>
                Decline
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** Families: tell the school a child will be (or was) away, and see the answers. */
export function FamilyAbsenceCard({ studentId, firstName }: { studentId: string; firstName: string }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["absence-requests", schoolId], queryFn: () => attendanceApi.absenceRequests() });
  const mine = (list.data ?? []).filter((r) => r.student.id === studentId).slice(0, 3);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(todayIso());
  const [to, setTo] = useState(todayIso());
  const [reason, setReason] = useState("");
  const send = useMutation({
    mutationFn: () => attendanceApi.requestAbsence({ studentId, fromDate: from, toDate: to < from ? from : to, reason: reason.trim() }),
    onSuccess: () => {
      toast.success("Sent to the class teacher. You'll be notified of the answer.");
      setOpen(false);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["absence-requests", schoolId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <CalendarX2 className="h-4 w-4 text-muted-foreground" aria-hidden />
          Absence
        </h2>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Report an absence
        </Button>
      </div>
      {mine.length === 0 ? (
        <p className="text-sm text-secondary">Will {firstName} be away? Tell the class teacher here and it&apos;s marked as excused.</p>
      ) : (
        <ul className="space-y-2">
          {mine.map((r) => (
            <li key={r.id} className="text-sm">
              <p className="flex flex-wrap items-center gap-2 text-foreground">
                {span(r)} <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
              </p>
              <p className="line-clamp-1 text-xs text-secondary">{r.decisionNote ?? r.reason}</p>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Dialog open onOpenChange={(o) => !o && !send.isPending && setOpen(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Report an absence</DialogTitle>
              <DialogDescription>{firstName}&apos;s class teacher approves it, and the register marks those days as excused.</DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (reason.trim().length >= 3) send.mutate();
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <FormField label="First day" required>
                  <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                </FormField>
                <FormField label="Last day" required>
                  <Input type="date" value={to < from ? from : to} min={from} onChange={(e) => setTo(e.target.value)} />
                </FormField>
              </div>
              <FormField label="Reason" required>
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Fever; a family wedding in Pokhara…" />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={send.isPending}>
                  Cancel
                </Button>
                <Button type="submit" loading={send.isPending} disabled={reason.trim().length < 3}>
                  Send to the class teacher
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
