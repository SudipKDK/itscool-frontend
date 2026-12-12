"use client";

import { useState } from "react";
import { format } from "date-fns";
import Link from "next/link";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FolderKanban, Paperclip, Plus } from "lucide-react";
import { academicApi, assignmentsApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import type { Section } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  PageHeader,
  TableSkeleton,
  Textarea,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function AssignmentsPage() {
  return (
    <RequirePermission permission="assignment.list" module="homework">
      <AssignmentsContent />
    </RequirePermission>
  );
}

function AssignmentsContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [now] = useState(() => Date.now());
  const [sectionId, setSectionId] = useState("");
  const [when, setWhen] = useState<"" | "upcoming" | "past">("");
  const [createOpen, setCreateOpen] = useState(false);

  const isManager = can("assignment.manage");
  const allSections = useQuery({
    queryKey: ["sections", schoolId],
    enabled: isManager && can("classroom.list"),
    queryFn: () => academicApi.listSections(),
  });
  const mySections = useQuery({
    queryKey: ["teacher-my-sections", schoolId],
    enabled: !isManager && can("classroom.read"),
    queryFn: () => teachersApi.mySections(),
  });
  const sections = (isManager ? allSections.data : mySections.data) ?? [];

  const assignments = useQuery({
    queryKey: ["assignments", schoolId, sectionId, when],
    queryFn: () =>
      assignmentsApi.list({
        ...(sectionId && { sectionId }),
        ...(when && { when }),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Homework"
        subtitle="Set homework, attach worksheets, and mark what comes back."
        actions={
          can("assignment.create") && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New assignment
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Section" className="min-w-[220px]">
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              placeholder="All sections"
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name}`,
              }))}
            />
          </FormField>
          <FormField label="Schedule" className="min-w-[160px]">
            <NativeSelect
              value={when}
              onChange={(e) => setWhen(e.target.value as "" | "upcoming" | "past")}
              placeholder="All deadlines"
              options={[
                { value: "upcoming", label: "Upcoming" },
                { value: "past", label: "Past due" },
              ]}
            />
          </FormField>
        </CardContent>
      </Card>

      {assignments.isLoading ? (
        <TableSkeleton />
      ) : assignments.error ? (
        <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} />
      ) : !assignments.data?.length ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No homework yet"
          description="Create homework for a class subject to notify students and collect submissions."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assignments.data.map((a) => {
            const past = new Date(a.dueAt).getTime() < now;
            return (
              <Link
                key={a.id}
                href={`/assignments/${a.id}`}
                className="group rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground group-hover:text-primary truncate">
                      {a.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {a.classSubject.section.grade.name} – {a.classSubject.section.name} · {a.classSubject.subject.name}
                    </p>
                  </div>
                  <Badge variant={past ? "neutral" : "primary"}>{past ? "Past due" : "Active"}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-secondary">{a.instructions}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>Due {formatDateTime(a.dueAt)}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    {a.documents.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="h-3 w-3" />
                        {a.documents.length}
                      </span>
                    )}
                    <span>{a._count.submissions} submission(s)</span>
                    {a.maxPoints !== null && <span>{a.maxPoints} pts</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {createOpen && (
        <CreateAssignmentDialog
          sections={sections}
          onClose={() => setCreateOpen(false)}
          onCreated={() => qc.invalidateQueries({ queryKey: ["assignments", schoolId] })}
        />
      )}
    </div>
  );
}

function CreateAssignmentDialog({
  sections,
  onClose,
  onCreated,
}: {
  sections: Section[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { schoolId, me, can } = useAuth();
  const isManager = can("assignment.manage");
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");

  const sectionDetail = useQuery({
    queryKey: ["section", schoolId, sectionId],
    enabled: !!sectionId,
    queryFn: () => academicApi.getSection(sectionId),
  });

  const subjects = (sectionDetail.data?.classSubjects ?? []).filter(
    (cs) => isManager || cs.teacher?.user.id === me?.id
  );

  const [classSubjectId, setClassSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  // datetime-local wants local wall time, not UTC.
  const [dueAt, setDueAt] = useState(() => format(Date.now() + 7 * 86_400_000, "yyyy-MM-dd'T'HH:mm"));
  const [maxPoints, setMaxPoints] = useState("10");

  const effectiveClassSubjectId =
    classSubjectId && subjects.some((s) => s.id === classSubjectId) ? classSubjectId : subjects[0]?.id ?? "";
  const subjectId = subjects.find((s) => s.id === effectiveClassSubjectId)?.subject.id;

  // The same homework for the class's other sections, where this subject is taught (by you, unless you manage homework).
  const current = sections.find((s) => s.id === sectionId);
  const siblings = sections.filter((s) => s.id !== sectionId && current && s.grade.id === current.grade.id && s.academicYear.id === current.academicYear.id);
  const siblingDetails = useQueries({
    queries: siblings.map((s) => ({ queryKey: ["section", schoolId, s.id], queryFn: () => academicApi.getSection(s.id) })),
  });
  const alsoOptions = siblingDetails.flatMap((q) => {
    const cs = q.data?.classSubjects?.find((c) => c.subject.id === subjectId && (isManager || c.teacher?.user.id === me?.id));
    return q.data && cs ? [{ classSubjectId: cs.id, label: `${q.data.grade.name} – ${q.data.name}` }] : [];
  });
  const [also, setAlso] = useState<string[]>([]);
  const alsoIds = also.filter((id) => alsoOptions.some((o) => o.classSubjectId === id));
  const [openedAt] = useState(() => Date.now());
  const pastDue = !!dueAt && new Date(dueAt).getTime() <= openedAt;

  const create = useMutation({
    mutationFn: () =>
      assignmentsApi.create({
        classSubjectId: effectiveClassSubjectId,
        title,
        instructions,
        dueAt: new Date(dueAt).toISOString(),
        maxPoints: maxPoints.trim() ? Number(maxPoints) : null,
        ...(alsoIds.length && { alsoClassSubjectIds: alsoIds }),
      }),
    onSuccess: (a) => {
      toast.success(a.sectionsAssigned && a.sectionsAssigned > 1 ? `Set for ${a.sectionsAssigned} sections & students notified` : "Assignment created & students notified");
      onCreated();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>New assignment</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Section" required>
              <NativeSelect
                value={sectionId}
                onChange={(e) => {
                  setSectionId(e.target.value);
                  setClassSubjectId("");
                }}
                options={sections.map((s) => ({
                  value: s.id,
                  label: `${s.grade.name} – ${s.name}`,
                }))}
              />
            </FormField>
            <FormField label="Subject" required>
              <NativeSelect
                value={effectiveClassSubjectId}
                onChange={(e) => setClassSubjectId(e.target.value)}
                placeholder={subjects.length ? undefined : "No eligible subjects"}
                options={subjects.map((cs) => ({ value: cs.id, label: cs.subject.name }))}
              />
            </FormField>
          </div>
          <FormField label="Title" required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Fractions worksheet" required />
          </FormField>
          <FormField label="Instructions" required>
            <Textarea rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Due date & time" required>
              <Input
                type="datetime-local"
                value={dueAt}
                min={format(openedAt, "yyyy-MM-dd'T'HH:mm")}
                onChange={(e) => setDueAt(e.target.value)}
                aria-invalid={pastDue || undefined}
                required
              />
            </FormField>
            <FormField label="Max points (optional)" hint="Leave empty for feedback-only">
              <Input type="number" step="0.01" min={0.01} value={maxPoints} onChange={(e) => setMaxPoints(e.target.value)} />
            </FormField>
          </div>
          {pastDue && <p className="-mt-2 text-xs text-danger">Pick a due date in the future.</p>}
          {alsoOptions.length > 0 && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium text-foreground">Also set for</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {alsoOptions.map((o) => (
                  <label key={o.classSubjectId} className="inline-flex items-center gap-2 text-sm text-secondary">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={alsoIds.includes(o.classSubjectId)}
                      onChange={(e) => setAlso((cur) => (e.target.checked ? [...cur, o.classSubjectId] : cur.filter((x) => x !== o.classSubjectId)))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!effectiveClassSubjectId || pastDue} loading={create.isPending}>
              Create assignment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
