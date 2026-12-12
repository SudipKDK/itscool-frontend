"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { guardiansApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Detail } from "@/components/shared/Detail";
import type { GuardianDetail } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
  PageHeader,
  statusBadgeVariant,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { humanize } from "@/lib/utils";

export default function GuardianDetailPage() {
  return (
    <RequirePermission permission="guardian.read">
      <GuardianDetailContent />
    </RequirePermission>
  );
}

function GuardianDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [linkOpen, setLinkOpen] = useState(false);

  const guardian = useQuery({
    queryKey: ["guardian", schoolId, id],
    queryFn: () => guardiansApi.get(id),
  });

  if (guardian.isLoading) return <div className="h-56 rounded-lg border border-border bg-surface animate-pulse" />;
  if (guardian.error || !guardian.data) {
    return <ErrorState error={guardian.error ?? "Guardian not found"} onRetry={() => void guardian.refetch()} />;
  }

  const g = guardian.data;
  const canEdit = can("guardian.update");

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link href="/guardians" className="hover:text-primary">← All guardians</Link>}
        title={`${g.firstName} ${g.lastName}`}
        subtitle={[g.occupation, g.phone, g.email].filter(Boolean).join(" · ") || "No contact details"}
        actions={
          canEdit && (
            <Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}>
              <KeyRound className="h-3.5 w-3.5" />
              {g.userId ? "Change portal user" : "Grant portal access"}
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <EditGuardianCard
          guardian={g}
          canEdit={canEdit}
          onSaved={() => qc.invalidateQueries({ queryKey: ["guardian", schoolId, id] })}
        />

        <Card>
          <CardHeader>
            <CardTitle>Children ({g.students.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {!g.students.length ? (
              <EmptyState title="No linked students" description="Link this guardian from a student's profile page." />
            ) : (
              <div className="divide-y divide-border">
                {g.students.map((s) => {
                  const enr = s.student.enrollments?.[0];
                  return (
                    <div key={s.student.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link href={`/students/${s.student.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
                            {s.student.firstName} {s.student.lastName}
                          </Link>
                          <Badge variant="neutral">{s.relationship}</Badge>
                          {s.isPrimary && <Badge variant="primary">Primary</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {enr ? `${enr.section.grade.name} – ${enr.section.name}` : "Unenrolled"}
                          {s.student.admissionNumber ? ` · Adm #${s.student.admissionNumber}` : ""}
                        </div>
                      </div>
                      <Badge variant={statusBadgeVariant(s.student.status)}>{humanize(s.student.status)}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {linkOpen && (
        <LinkGuardianUserDialog
          guardianId={g.id}
          onClose={() => setLinkOpen(false)}
          onLinked={() => qc.invalidateQueries({ queryKey: ["guardian", schoolId, id] })}
        />
      )}
    </div>
  );
}

function EditGuardianCard({
  guardian,
  canEdit,
  onSaved,
}: {
  guardian: GuardianDetail;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = useState(guardian.firstName);
  const [lastName, setLastName] = useState(guardian.lastName);
  const [phone, setPhone] = useState(guardian.phone ?? "");
  const [email, setEmail] = useState(guardian.email ?? "");
  const [occupation, setOccupation] = useState(guardian.occupation ?? "");
  const [notifyEmail, setNotifyEmail] = useState(guardian.notifyEmail);
  const [notifyInApp, setNotifyInApp] = useState(guardian.notifyInApp);

  const save = useMutation({
    mutationFn: () =>
      guardiansApi.update(guardian.id, {
        firstName,
        lastName,
        phone: phone.trim() || null,
        email: email.trim() || null,
        occupation: occupation.trim() || null,
        notifyEmail,
        notifyInApp,
      }),
    onSuccess: () => {
      toast.success("Guardian updated");
      onSaved();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Profile &amp; preferences</CardTitle>
          <Badge variant={guardian.userId ? "success" : "neutral"}>
            {guardian.userId ? "Portal linked" : "No portal account"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          // Read-only for those who can't edit: plain text, not greyed-out boxes.
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Detail label="Name" value={`${guardian.firstName} ${guardian.lastName}`} />
            <Detail label="Phone" value={guardian.phone ?? "Not given"} />
            <Detail label="Email" value={guardian.email ?? "Not given"} />
            <Detail label="Occupation" value={guardian.occupation ?? "Not given"} />
          </dl>
        ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name" required>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </FormField>
            <FormField label="Last name" required>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </FormField>
            <FormField label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Occupation">
            <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
          </FormField>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              {/* No address, no emails: shown off so nobody thinks alerts are going out. */}
              <input type="checkbox" checked={notifyEmail && !!email.trim()} onChange={(e) => setNotifyEmail(e.target.checked)} disabled={!email.trim()} className="h-4 w-4 accent-primary" />
              Send absence, exam &amp; billing emails
              {!email.trim() && <span className="text-muted-foreground">(add an email first)</span>}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={notifyInApp} onChange={(e) => setNotifyInApp(e.target.checked)} className="h-4 w-4 accent-primary" />
              Show in-app notifications
            </label>
          </div>
          <Button type="submit" size="sm" loading={save.isPending}>
            Save profile
          </Button>
        </form>
        )}
      </CardContent>
    </Card>
  );
}

function LinkGuardianUserDialog({
  guardianId,
  onClose,
  onLinked,
}: {
  guardianId: string;
  onClose: () => void;
  onLinked: () => void;
}) {
  const [email, setEmail] = useState("");
  const link = useMutation({
    mutationFn: () => guardiansApi.linkUser(guardianId, email),
    onSuccess: () => {
      toast.success("Guardian portal access granted");
      onLinked();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Link guardian portal account</DialogTitle>
          <DialogDescription>
            Enter the email of a registered user to grant them GUARDIAN portal access and notifications.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            link.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Registered email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={link.isPending}>
              Link account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
