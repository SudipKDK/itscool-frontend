"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Plus } from "lucide-react";
import { api, academicApi, enrollmentsApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ENROLLMENT_STATUSES, type Enrollment, type EnrollmentStatus } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
  NativeSelect,
  PageHeader,
  PaginationBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  statusBadgeVariant,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { humanize } from "@/lib/utils";

export default function EnrollmentsPage() {
  return (
    <RequirePermission permission="enrollment.list">
      <EnrollmentsContent />
    </RequirePermission>
  );
}

function EnrollmentsContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [yearId, setYearId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Enrollment | null>(null);

  const years = useQuery({
    queryKey: ["academic-years", schoolId],
    enabled: can("academicYear.list"),
    queryFn: () => academicApi.listYears(),
  });

  const sections = useQuery({
    queryKey: ["sections", schoolId],
    enabled: can("classroom.list"),
    queryFn: () => academicApi.listSections(),
  });

  const enrollments = useQuery({
    queryKey: ["enrollments", schoolId, page, yearId, sectionId, status],
    queryFn: () =>
      enrollmentsApi.list({
        page,
        pageSize: 20,
        ...(yearId && { academicYearId: yearId }),
        ...(sectionId && { sectionId }),
        ...(status && { status }),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollments"
        subtitle="Manage student section placements, transfers, and year-end promotions."
        actions={
          can("enrollment.create") && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setPromoteOpen(true)}>
                <ArrowRightLeft className="h-4 w-4" />
                Promote section
              </Button>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New enrollment
              </Button>
            </div>
          )
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Academic year" className="min-w-[180px]">
            <NativeSelect
              value={yearId}
              onChange={(e) => {
                setYearId(e.target.value);
                setPage(1);
              }}
              placeholder="All years"
              options={(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))}
            />
          </FormField>
          <FormField label="Section" className="min-w-[200px]">
            <NativeSelect
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setPage(1);
              }}
              placeholder="All sections"
              options={(sections.data ?? []).map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Status" className="min-w-[150px]">
            <NativeSelect
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              placeholder="All statuses"
              options={ENROLLMENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </FormField>
        </CardContent>
      </Card>

      {enrollments.isLoading ? (
        <TableSkeleton />
      ) : enrollments.error ? (
        <ErrorState error={enrollments.error} onRetry={() => void enrollments.refetch()} />
      ) : !enrollments.data?.data.length ? (
        <EmptyState icon={<ArrowRightLeft className="h-5 w-5" />} title="No enrollments found" description="Create an enrollment to place an active student in a section." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Academic year</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Roll #</TableHead>
                <TableHead>Status</TableHead>
                {can("enrollment.update") && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {enrollments.data.data.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>
                    <Link href={`/students/${e.student.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
                      {e.student.firstName} {e.student.lastName}
                    </Link>
                    {e.student.admissionNumber && (
                      <div className="font-mono text-xs text-muted-foreground">{e.student.admissionNumber}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-secondary">{e.academicYear?.name ?? "—"}</TableCell>
                  <TableCell>
                    <Link href={`/sections/${e.section.id}`} className="text-secondary hover:text-primary hover:underline">
                      {e.section.grade.name} – {e.section.name}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums text-secondary">{e.rollNumber ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(e.status)}>{humanize(e.status)}</Badge>
                  </TableCell>
                  {can("enrollment.update") && (
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" onClick={() => setEditTarget(e)}>
                        Edit / Transfer
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar meta={enrollments.data.meta} onPageChange={setPage} />
        </Card>
      )}

      {createOpen && (
        <CreateEnrollmentDialog
          sections={sections.data ?? []}
          onClose={() => setCreateOpen(false)}
          onCreated={() => qc.invalidateQueries({ queryKey: ["enrollments", schoolId] })}
        />
      )}

      {promoteOpen && (
        <PromoteBulkDialog
          sections={sections.data ?? []}
          onClose={() => setPromoteOpen(false)}
          onPromoted={() => qc.invalidateQueries({ queryKey: ["enrollments", schoolId] })}
        />
      )}

      {editTarget && (
        <EditEnrollmentModal
          enrollment={editTarget}
          sections={sections.data ?? []}
          onClose={() => setEditTarget(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["enrollments", schoolId] })}
        />
      )}
    </div>
  );
}

function CreateEnrollmentDialog({
  sections,
  onClose,
  onCreated,
}: {
  sections: { id: string; name: string; grade: { name: string }; academicYear: { name: string } }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { schoolId } = useAuth();
  const students = useQuery({
    queryKey: ["students-active-select", schoolId],
    queryFn: () => api.listAll((page) => studentsApi.list({ status: "ACTIVE", pageSize: 100, page })),
  });

  const [studentId, setStudentId] = useState("");
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [rollNumber, setRollNumber] = useState("");

  const create = useMutation({
    mutationFn: () => enrollmentsApi.create({ studentId, sectionId, rollNumber: rollNumber.trim() || null }),
    onSuccess: () => {
      toast.success("Enrollment created");
      onCreated();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New enrollment</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Active student" required>
            <NativeSelect
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Select student"
              required
              options={(students.data?.data ?? []).map((s) => ({
                value: s.id,
                label: `${s.firstName} ${s.lastName}${s.admissionNumber ? ` (${s.admissionNumber})` : ""}`,
              }))}
            />
          </FormField>
          <FormField label="Section" required>
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              required
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Roll number (optional)">
            <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!studentId || !sectionId} loading={create.isPending}>
              Enroll
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PromoteBulkDialog({
  sections,
  onClose,
  onPromoted,
}: {
  sections: { id: string; name: string; grade: { name: string }; academicYear: { name: string; startDate: string } }[];
  onClose: () => void;
  onPromoted: () => void;
}) {
  const [fromSectionId, setFromSectionId] = useState(sections[0]?.id ?? "");
  const [pickedTo, setToSectionId] = useState("");
  const from = sections.find((s) => s.id === fromSectionId);
  // Only sections in a later year: promotion never moves a class sideways within one.
  const targets = from ? sections.filter((s) => s.academicYear.startDate > from.academicYear.startDate) : [];
  const toSectionId = targets.some((s) => s.id === pickedTo) ? pickedTo : (targets[0]?.id ?? "");
  const [outcome, setOutcome] = useState<"PROMOTED" | "REPEATED">("PROMOTED");

  const promote = useMutation({
    mutationFn: () => enrollmentsApi.promote({ fromSectionId, toSectionId, outcome }),
    onSuccess: (res) => {
      toast.success(`Moved ${res.moved} student(s)`);
      onPromoted();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Promote / repeat section</DialogTitle>
          <DialogDescription>
            Closes all active enrollments in the source section and enrolls those students in a section from a later academic year.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            promote.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="From section" required>
            <NativeSelect
              value={fromSectionId}
              onChange={(e) => setFromSectionId(e.target.value)}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="To section (later year)" required>
            <NativeSelect
              value={toSectionId}
              onChange={(e) => setToSectionId(e.target.value)}
              placeholder={targets.length ? undefined : "No sections in a later year yet"}
              options={targets.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Source outcome">
            <NativeSelect
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as "PROMOTED" | "REPEATED")}
              options={[
                { value: "PROMOTED", label: "Promoted" },
                { value: "REPEATED", label: "Repeated" },
              ]}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!fromSectionId || !toSectionId || fromSectionId === toSectionId} loading={promote.isPending}>
              Promote students
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditEnrollmentModal({
  enrollment,
  sections,
  onClose,
  onSaved,
}: {
  enrollment: Enrollment;
  sections: { id: string; name: string; grade: { name: string }; academicYear: { id: string; name: string } }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [sectionId, setSectionId] = useState(enrollment.section.id);
  const [rollNumber, setRollNumber] = useState(enrollment.rollNumber ?? "");
  const [status, setStatus] = useState<EnrollmentStatus>(enrollment.status);

  const sameYearSections = enrollment.academicYear
    ? sections.filter((s) => s.academicYear.id === enrollment.academicYear!.id)
    : sections;

  const save = useMutation({
    mutationFn: () =>
      enrollmentsApi.update(enrollment.id, {
        sectionId,
        rollNumber: rollNumber.trim() || null,
        status,
      }),
    onSuccess: () => {
      toast.success("Enrollment updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {enrollment.student.firstName} {enrollment.student.lastName}
          </DialogTitle>
          <DialogDescription>Transfer within the same academic year or update roll number &amp; status.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Section">
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              options={sameYearSections.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))}
            />
          </FormField>
          <FormField label="Roll number">
            <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
          </FormField>
          <FormField label="Status">
            <NativeSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
              options={ENROLLMENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
