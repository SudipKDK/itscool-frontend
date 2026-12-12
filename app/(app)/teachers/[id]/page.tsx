"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, toInputDate } from "@/lib/dates";
import { teacherName } from "@/lib/format";
import { Detail } from "@/components/shared/Detail";
import type { TeacherDetail } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function TeacherDetailPage() {
  return (
    <RequirePermission permission="teacher.read">
      <TeacherDetailContent />
    </RequirePermission>
  );
}

function TeacherDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();

  const teacher = useQuery({
    queryKey: ["teacher", schoolId, id],
    queryFn: () => teachersApi.get(id),
  });

  if (teacher.isLoading) return <div className="h-56 rounded-lg border border-border bg-surface animate-pulse" />;
  if (teacher.error || !teacher.data) {
    return <ErrorState error={teacher.error ?? "Teacher not found"} onRetry={() => void teacher.refetch()} />;
  }

  const t = teacher.data;
  const canEdit = can("teacher.update");

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link href="/teachers" className="hover:text-primary">← All teachers</Link>}
        title={
          <span className="flex items-center gap-2.5 flex-wrap">
            <span>{teacherName(t)}</span>
            <Badge variant={t.isActive ? "success" : "neutral"}>{t.isActive ? "Active" : "Inactive"}</Badge>
          </span>
        }
        subtitle={[teacherName(t) !== t.user.email && t.user.email, t.employeeId && `ID ${t.employeeId}`, t.designation, `Joined ${formatDate(t.joinedAt)}`].filter(Boolean).join(" · ")}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <EditTeacherCard
          teacher={t}
          canEdit={canEdit}
          onSaved={() => qc.invalidateQueries({ queryKey: ["teacher", schoolId, id] })}
        />

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Class teacher of ({t.sections.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {!t.sections.length ? (
                <EmptyState title="Not a class teacher" description="Assign a class teacher from the section detail page." />
              ) : (
                <div className="divide-y divide-border">
                  {t.sections.map((s) => (
                    <div key={s.id} className="py-2 text-sm">
                      <Link href={`/sections/${s.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
                        {s.grade.name} – {s.name}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Teaching ({t.classSubjects.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {!t.classSubjects.length ? (
                <EmptyState title="No subjects assigned" description="Assign subjects to this teacher from each section." />
              ) : (
                <div className="divide-y divide-border">
                  {t.classSubjects.map((cs) => (
                    <div key={cs.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="font-medium text-foreground">{cs.subject.name}</span>
                      <Link href={`/sections/${cs.section.id}`} className="text-xs text-primary hover:underline">
                        {cs.section.grade.name} – {cs.section.name}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function EditTeacherCard({
  teacher,
  canEdit,
  onSaved,
}: {
  teacher: TeacherDetail;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const [employeeId, setEmployeeId] = useState(teacher.employeeId ?? "");
  const [designation, setDesignation] = useState(teacher.designation ?? "");
  const [joinedAt, setJoinedAt] = useState(toInputDate(teacher.joinedAt));
  const [isActive, setIsActive] = useState(teacher.isActive);
  const [firstName, setFirstName] = useState(teacher.firstName ?? "");
  const [lastName, setLastName] = useState(teacher.lastName ?? "");
  const [phone, setPhone] = useState(teacher.phone ?? "");
  const [qualifications, setQualifications] = useState(teacher.qualifications ?? "");

  const save = useMutation({
    mutationFn: () =>
      teachersApi.update(teacher.id, {
        employeeId: employeeId.trim() || null,
        designation: designation.trim() || null,
        joinedAt,
        isActive,
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
        phone: phone.trim() || null,
        qualifications: qualifications.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Teacher profile updated");
      onSaved();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>Teacher profile</CardTitle>
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          // Read-only for those who can't edit: plain text, not greyed-out boxes.
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Detail label="Name" value={[teacher.firstName, teacher.lastName].filter(Boolean).join(" ") || "Not given"} />
            <Detail label="Email" value={teacher.user.email} />
            <Detail label="Phone" value={teacher.phone ?? "Not given"} />
            <Detail label="Designation" value={teacher.designation ?? "Not set"} />
            <Detail label="Qualifications" value={teacher.qualifications ?? "Not given"} />
            <Detail label="Employee ID" value={teacher.employeeId ?? "Not set"} mono={!!teacher.employeeId} />
            <Detail label="Joined" value={formatDate(teacher.joinedAt)} />
            <Detail label="Status" value={teacher.isActive ? "Active" : "Inactive"} />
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
            <FormField label="First name">
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </FormField>
            <FormField label="Last name">
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Phone">
            <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977 98…" />
          </FormField>
          <FormField label="Qualifications">
            <Input value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="M.Ed. (Mathematics), TU" />
          </FormField>
          <FormField label="Employee ID">
            <Input value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
          </FormField>
          <FormField label="Designation">
            <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </FormField>
          <FormField label="Joined date">
            <Input type="date" value={joinedAt} onChange={(e) => setJoinedAt(e.target.value)} />
          </FormField>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
             
              className="h-4 w-4 accent-primary"
            />
            Active (deactivating revokes the TEACHER role)
          </label>
          <Button type="submit" size="sm" loading={save.isPending}>
            Save changes
          </Button>
        </form>
        )}
      </CardContent>
    </Card>
  );
}
