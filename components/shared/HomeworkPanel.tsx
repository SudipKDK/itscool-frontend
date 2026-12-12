"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { BookOpenCheck, ExternalLink, Upload } from "lucide-react";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import type { StudentAssignment } from "@/lib/types";
import {
  AlertBanner,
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
  Textarea,
  statusBadgeVariant,
} from "@/components/ui";
import { DocumentChips } from "./DocumentsPanel";
import { humanize } from "@/lib/utils";

const submitSchema = z.object({
  body: z.string().trim().min(1, "Write your answer or summarize attached work").max(20_000),
  link: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\//i.test(v), "Link must start with http:// or https://")
    .optional(),
});

/** An on-time hand-in that would turn late if changed now (an unchanged save keeps its time). */
const turnsLate = (a: StudentAssignment) => !!a.submission && !a.submission.late && Date.parse(a.dueAt) < Date.now();

export function HomeworkPanel({ studentId, canSubmit }: { studentId: string; canSubmit: boolean }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<StudentAssignment | null>(null);

  const queryKey = ["student-assignments", schoolId, studentId];
  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => studentsApi.assignments(studentId),
  });

  if (isLoading) return <div className="h-44 rounded-lg border border-border bg-surface animate-pulse" />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data?.length) {
    return (
      <EmptyState
        icon={<BookOpenCheck className="h-5 w-5" />}
        title="No homework assigned"
        description="Assignments for this student's current section will appear here."
      />
    );
  }

  return (
    <>
      <div className="space-y-3">
        {data.map((a) => (
          <Card key={a.id}>
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-medium text-foreground">{a.title}</h4>
                    <Badge variant={statusBadgeVariant(a.status)}>{humanize(a.status)}</Badge>
                    {a.submission?.late && <Badge variant="warning">Late</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {a.classSubject.subject.name}
                    {a.classSubject.teacher ? ` · ${a.classSubject.teacher.user.email}` : ""} · Due {formatDateTime(a.dueAt)}
                    {a.maxPoints !== null ? ` · ${a.maxPoints} pts` : ""}
                  </p>
                </div>

                {canSubmit && !a.submission?.gradedAt && (
                  <Button size="xs" variant={a.submission ? "outline" : "primary"} onClick={() => setSelected(a)}>
                    {!a.submission ? "Submit work" : turnsLate(a) ? "Resubmit (will be late)" : "Edit submission"}
                  </Button>
                )}
              </div>

              <p className="text-sm text-secondary whitespace-pre-wrap">{a.instructions}</p>

              {a.documents.length > 0 && (
                <div className="space-y-1">
                  <div className="text-2xs font-medium text-muted-foreground">Teacher attachments</div>
                  <DocumentChips docs={a.documents} />
                </div>
              )}

              {a.submission && (
                <div className="rounded-lg border border-border bg-canvas p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      Submitted {formatDateTime(a.submission.submittedAt)}
                    </span>
                    {a.submission.gradedAt && (
                      <span className="font-medium text-success tabular-nums">
                        Graded
                        {a.submission.points !== null && a.maxPoints !== null
                          ? `: ${a.submission.points} / ${a.maxPoints}`
                          : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-secondary whitespace-pre-wrap">{a.submission.body}</p>
                  {a.submission.link && (
                    <a
                      href={a.submission.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {a.submission.link}
                    </a>
                  )}
                  <DocumentChips
                    docs={a.submission.documents}
                    canDelete={canSubmit && !a.submission.gradedAt}
                    onDeleted={() => qc.invalidateQueries({ queryKey })}
                  />
                  {a.submission.feedback && (
                    <div className="border-t border-border pt-2 text-xs">
                      <span className="font-medium text-foreground">Teacher feedback: </span>
                      <span className="text-secondary">{a.submission.feedback}</span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {selected && (
        <SubmitAssignmentDialog
          studentId={studentId}
          assignment={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey });
          }}
        />
      )}
    </>
  );
}

function SubmitAssignmentDialog({
  studentId,
  assignment,
  onClose,
  onSaved,
}: {
  studentId: string;
  assignment: StudentAssignment;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const form = useForm<z.infer<typeof submitSchema>>({
    resolver: zodResolver(submitSchema),
    defaultValues: {
      body: assignment.submission?.body ?? "",
      link: assignment.submission?.link ?? "",
    },
  });

  const submit = useMutation({
    mutationFn: async (values: z.infer<typeof submitSchema>) => {
      await studentsApi.submitAssignment(studentId, assignment.id, {
        body: values.body,
        link: values.link || null,
      });
      for (const file of files) {
        await studentsApi.uploadSubmissionDocument(studentId, assignment.id, file);
      }
    },
    onSuccess: () => {
      toast.success("Homework submitted");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const late = turnsLate(assignment);
  const existingFiles = assignment.submission?.documents.length ?? 0;
  const remainingSlots = Math.max(0, 5 - existingFiles - files.length);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{assignment.title}</DialogTitle>
          <DialogDescription>
            Due {formatDateTime(assignment.dueAt)}. Submissions after the due date are accepted and marked late.
          </DialogDescription>
        </DialogHeader>
        {late && (
          <AlertBanner tone="warning" title="Changing this now marks it late">
            You handed this in on time. If you save changes, your work is marked late with today&apos;s time. Attaching more files keeps it on time.
          </AlertBanner>
        )}
        <form onSubmit={form.handleSubmit((v) => submit.mutate(v))} className="space-y-4">
          <FormField label="Your answer / notes" required error={form.formState.errors.body?.message}>
            <Textarea rows={4} placeholder="Write your response or describe attached files…" {...form.register("body")} />
          </FormField>

          <FormField label="External link (optional)" error={form.formState.errors.link?.message}>
            <Input type="url" placeholder="https://..." {...form.register("link")} />
          </FormField>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">
                Attach files ({existingFiles + files.length}/5)
              </span>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []).slice(0, remainingSlots);
                  setFiles((prev) => [...prev, ...picked].slice(0, 5 - existingFiles));
                  if (fileRef.current) fileRef.current.value = "";
                }}
              />
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={remainingSlots === 0}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Add file
              </Button>
            </div>
            {files.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {files.map((f, idx) => (
                  <Badge key={idx} variant="neutral" className="gap-1.5">
                    <span className="max-w-[160px] truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${f.name}`}
                      className="text-muted-foreground hover:text-danger"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submit.isPending}>
              {late ? "Save and mark late" : "Save submission"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
