"use client";

import { useState } from "react";
import { format } from "date-fns";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Trash2 } from "lucide-react";
import { assignmentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import type { SubmissionRow } from "@/lib/types";
import {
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
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  Textarea,
} from "@/components/ui";
import { AssignmentUploadButton, DocumentChips } from "@/components/shared/DocumentsPanel";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function AssignmentDetailPage() {
  return (
    <RequirePermission permission="assignment.list" module="homework">
      <AssignmentDetailContent />
    </RequirePermission>
  );
}

function AssignmentDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();

  const assignment = useQuery({
    queryKey: ["assignment", schoolId, id],
    queryFn: () => assignmentsApi.get(id),
  });

  const submissions = useQuery({
    queryKey: ["assignment-submissions", schoolId, id],
    queryFn: () => assignmentsApi.submissions(id),
  });

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [gradeTarget, setGradeTarget] = useState<SubmissionRow | null>(null);
  const markMissing = useMutation({
    mutationFn: () => assignmentsApi.markMissing(id),
    onSuccess: (r) => {
      toast.success(r.marked ? `${r.marked} ${r.marked === 1 ? "student" : "students"} marked as not handed in` : "Everyone has handed something in");
      void qc.invalidateQueries({ queryKey: ["assignment-submissions", schoolId, id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const del = useMutation({
    mutationFn: () => assignmentsApi.del(id),
    onSuccess: () => {
      toast.success("Assignment deleted");
      router.replace("/assignments");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (assignment.isLoading) return <div className="h-64 rounded-lg border border-border bg-surface animate-pulse" />;
  if (assignment.error || !assignment.data) {
    return <ErrorState error={assignment.error ?? "Assignment not found"} onRetry={() => void assignment.refetch()} />;
  }

  const a = assignment.data;
  const canUpdate = can("assignment.update");
  const canDelete = can("assignment.delete");

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link href="/assignments" className="hover:text-primary">← All assignments</Link>}
        title={a.title}
        subtitle={`${a.classSubject.section.grade.name} – ${a.classSubject.section.name} · ${a.classSubject.subject.name} · Due ${formatDateTime(a.dueAt)}${
          a.maxPoints !== null ? ` · ${a.maxPoints} pts` : " · Feedback only"
        }`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canUpdate && (
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                Edit
              </Button>
            )}
            {canDelete && a._count.submissions === 0 && (
              <Button size="sm" variant="danger-outline" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Instructions &amp; worksheets</CardTitle>
          {canUpdate && (
            <AssignmentUploadButton
              assignmentId={a.id}
              disabled={a.documents.length >= 10}
              onUploaded={() => qc.invalidateQueries({ queryKey: ["assignment", schoolId, id] })}
            />
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-secondary whitespace-pre-wrap">{a.instructions}</p>
          <DocumentChips
            docs={a.documents}
            canDelete={canUpdate}
            onDeleted={() => qc.invalidateQueries({ queryKey: ["assignment", schoolId, id] })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Submissions ({submissions.data?.length ?? 0})</CardTitle>
          {canUpdate && (submissions.data ?? []).some((r) => r.enrolled && r.missing && !r.submission) && (
            <Button size="sm" variant="outline" onClick={() => markMissing.mutate()} loading={markMissing.isPending}>
              Mark the rest as not handed in{a.maxPoints !== null ? " (0 pts)" : ""}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {submissions.isLoading ? (
            <div className="h-32 rounded-md bg-muted animate-pulse" />
          ) : submissions.error ? (
            <ErrorState error={submissions.error} onRetry={() => void submissions.refetch()} />
          ) : !submissions.data?.length ? (
            <EmptyState title="No students enrolled" />
          ) : (
            <div className="divide-y divide-border">
              {submissions.data.map((row) => {
                const sub = row.submission;
                return (
                  <div key={row.student.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {row.rollNumber && (
                          <span className="text-xs text-muted-foreground tabular-nums">#{row.rollNumber}</span>
                        )}
                        <Link href={`/students/${row.student.id}`} className="text-sm font-medium text-foreground hover:text-primary hover:underline">
                          {row.student.name}
                        </Link>
                        {!sub ? (
                          <Badge variant={row.missing ? "danger" : "neutral"}>
                            {row.missing ? "Missing" : "Not submitted"}
                          </Badge>
                        ) : (
                          <>
                            <Badge variant={sub.kind === "MISSING" ? "danger" : sub.gradedAt ? "success" : "info"}>
                              {sub.kind === "MISSING" ? "Not handed in" : sub.gradedAt ? "Graded" : "Submitted"}
                            </Badge>
                            {sub.kind === "PAPER" && <Badge variant="neutral">On paper</Badge>}
                            {sub.late && <Badge variant="warning">Late</Badge>}
                            {sub.gradedAt && sub.points !== null && a.maxPoints !== null && (
                              <span className="text-xs font-medium text-foreground tabular-nums">
                                {sub.points} / {a.maxPoints}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {sub && canUpdate && (
                        <Button size="xs" variant={sub.gradedAt ? "outline" : "primary"} onClick={() => setGradeTarget(row)}>
                          {sub.gradedAt ? "Regrade" : "Grade"}
                        </Button>
                      )}
                      {!sub && row.enrolled && canUpdate && (
                        <Button size="xs" variant="outline" onClick={() => setGradeTarget(row)}>
                          Record paper hand-in
                        </Button>
                      )}
                    </div>

                    {sub && (sub.body || sub.link || sub.documents.length > 0 || sub.feedback) && (
                      <div className="rounded-lg border border-border bg-canvas p-3 space-y-2">
                        <div className="text-2xs text-muted-foreground">Submitted {formatDateTime(sub.submittedAt)}</div>
                        <p className="text-xs text-secondary whitespace-pre-wrap">{sub.body}</p>
                        {sub.link && (
                          <a
                            href={sub.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {sub.link}
                          </a>
                        )}
                        <DocumentChips docs={sub.documents} />
                        {sub.feedback && (
                          <div className="border-t border-border pt-2 text-xs">
                            <span className="font-medium text-foreground">Feedback: </span>
                            <span className="text-secondary">{sub.feedback}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {editOpen && (
        <EditAssignmentDialog
          assignment={a}
          onClose={() => setEditOpen(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["assignment", schoolId, id] })}
        />
      )}

      {gradeTarget && (
        <GradeSubmissionDialog
          key={gradeTarget.student.id}
          assignmentId={a.id}
          maxPoints={a.maxPoints}
          row={gradeTarget}
          // The next hand-in still to grade, after this one in roll order.
          next={(() => {
            const rows = submissions.data ?? [];
            const at = rows.findIndex((r) => r.student.id === gradeTarget.student.id);
            return [...rows.slice(at + 1), ...rows.slice(0, at)].find((r) => r.submission && !r.submission.gradedAt) ?? null;
          })()}
          onNext={setGradeTarget}
          onClose={() => setGradeTarget(null)}
          onGraded={() => qc.invalidateQueries({ queryKey: ["assignment-submissions", schoolId, id] })}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete assignment?"
        description="This removes the assignment permanently."
        confirmLabel="Delete"
        loading={del.isPending}
        onConfirm={() => del.mutate()}
      />
    </div>
  );
}

function EditAssignmentDialog({
  assignment,
  onClose,
  onSaved,
}: {
  assignment: { id: string; title: string; instructions: string; dueAt: string; maxPoints: number | null };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(assignment.title);
  const [instructions, setInstructions] = useState(assignment.instructions);
  const [dueAt, setDueAt] = useState(format(new Date(assignment.dueAt), "yyyy-MM-dd'T'HH:mm"));
  const [maxPoints, setMaxPoints] = useState(assignment.maxPoints !== null ? String(assignment.maxPoints) : "");

  const save = useMutation({
    mutationFn: () =>
      assignmentsApi.update(assignment.id, {
        title,
        instructions,
        dueAt: new Date(dueAt).toISOString(),
        maxPoints: maxPoints.trim() ? Number(maxPoints) : null,
      }),
    onSuccess: () => {
      toast.success("Assignment updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Edit assignment</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Title" required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </FormField>
          <FormField label="Instructions" required>
            <Textarea rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Due date & time" required>
              <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} required />
            </FormField>
            <FormField label="Max points">
              <Input type="number" step="0.01" min={0.01} value={maxPoints} onChange={(e) => setMaxPoints(e.target.value)} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function GradeSubmissionDialog({
  assignmentId,
  maxPoints,
  row,
  next,
  onNext,
  onClose,
  onGraded,
}: {
  assignmentId: string;
  maxPoints: number | null;
  row: SubmissionRow;
  next: SubmissionRow | null;
  onNext: (row: SubmissionRow) => void;
  onClose: () => void;
  onGraded: () => void;
}) {
  const [andNext, setAndNext] = useState(false);
  const done = () => {
    onGraded();
    if (andNext && next) onNext(next);
    else onClose();
  };
  const sendBack = useMutation({
    mutationFn: () => assignmentsApi.returnForChanges(assignmentId, row.student.id, feedback.trim() || null),
    onSuccess: () => {
      toast.success("Returned for changes. The student has been told.");
      done();
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const [points, setPoints] = useState(row.submission?.points !== null && row.submission?.points !== undefined ? String(row.submission.points) : "");
  const [feedback, setFeedback] = useState(row.submission?.feedback ?? "");

  const grade = useMutation({
    mutationFn: () =>
      assignmentsApi.grade(assignmentId, row.student.id, {
        points: maxPoints !== null && points.trim() !== "" ? Number(points) : null,
        feedback: feedback.trim() || null,
        ...(!row.submission && { onPaper: true }),
      }),
    onSuccess: () => {
      toast.success("Submission graded");
      done();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {row.submission ? "Grade" : "Paper hand-in"} · {row.student.name}
          </DialogTitle>
          <DialogDescription>
            {row.submission
              ? "Grading locks the student's submission and sends an in-app notification. To ask for changes instead, write what to fix and return it."
              : "Record work handed in on paper, with its grade. The student is notified."}
          </DialogDescription>
        </DialogHeader>
        {row.submission && row.submission.kind !== "PAPER" && row.submission.kind !== "MISSING" && (
          <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-canvas p-3">
            <div className="text-2xs text-muted-foreground">
              Submitted {formatDateTime(row.submission.submittedAt)}
              {row.submission.late && " · late"}
            </div>
            <p className="whitespace-pre-wrap text-xs text-secondary">{row.submission.body}</p>
            {row.submission.link && (
              <a href={row.submission.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                <ExternalLink className="h-3 w-3" />
                {row.submission.link}
              </a>
            )}
            <DocumentChips docs={row.submission.documents} />
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            grade.mutate();
          }}
          className="space-y-4"
        >
          {maxPoints !== null && (
            <FormField label={`Points (out of ${maxPoints})`}>
              <Input type="number" step="0.01" min={0} max={maxPoints} value={points} onChange={(e) => setPoints(e.target.value)} />
            </FormField>
          )}
          <FormField label="Feedback">
            <Textarea rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Constructive feedback…" />
          </FormField>
          {next && (
            <label className="flex items-center gap-2 text-sm text-secondary">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={andNext} onChange={(e) => setAndNext(e.target.checked)} />
              Then open the next hand-in ({next.student.name})
            </label>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {row.submission && (
              <Button type="button" variant="outline" onClick={() => sendBack.mutate()} loading={sendBack.isPending} disabled={!feedback.trim() || grade.isPending}>
                {row.submission.kind === "MISSING" ? "Let them hand it in late" : "Return for changes"}
              </Button>
            )}
            <Button type="submit" loading={grade.isPending} disabled={sendBack.isPending}>
              Save grade
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
