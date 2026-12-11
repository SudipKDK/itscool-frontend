"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Eye, EyeOff, FileText, Trash2, Upload } from "lucide-react";
import { documentsApi, studentsApi, assignmentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { DOCUMENT_CATEGORIES, type DocumentCategory, type StoredDocument } from "@/lib/types";
import { formatBytes } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  NativeSelect,
} from "@/components/ui";

const CATEGORY_LABEL: Record<DocumentCategory, string> = {
  BIRTH_CERTIFICATE: "Birth certificate",
  TRANSFER_CERTIFICATE: "Transfer certificate",
  ID_PROOF: "ID proof",
  MEDICAL: "Medical",
  PHOTO: "Photo",
  CERTIFICATE: "Certificate",
  OTHER: "Other",
};

export function DocumentChips({
  docs,
  canDelete = false,
  onDeleted,
}: {
  docs: StoredDocument[];
  canDelete?: boolean;
  onDeleted?: () => void;
}) {
  const [confirmDoc, setConfirmDoc] = useState<StoredDocument | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => documentsApi.del(id),
    onSuccess: () => {
      toast.success("File removed");
      setConfirmDoc(null);
      onDeleted?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!docs.length) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs"
          >
            <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
            <button
              type="button"
              onClick={() => void documentsApi.download(doc.id).catch((e: Error) => toast.error(e.message))}
              className="font-medium text-foreground hover:text-primary hover:underline max-w-[180px] truncate"
              title={`${doc.name} (${formatBytes(doc.size)})`}
            >
              {doc.name}
            </button>
            <span className="text-2xs text-muted-foreground tabular-nums">{formatBytes(doc.size)}</span>
            {canDelete && (
              <button
                type="button"
                onClick={() => setConfirmDoc(doc)}
                className="ml-0.5 rounded p-0.5 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                aria-label={`Delete ${doc.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!confirmDoc}
        onOpenChange={(o) => !o && setConfirmDoc(null)}
        title="Remove document?"
        description={`"${confirmDoc?.name ?? ""}" will no longer be accessible.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => confirmDoc && remove.mutate(confirmDoc.id)}
      />
    </>
  );
}

export function StudentDocumentsPanel({ studentId }: { studentId: string }) {
  const { can, schoolId } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<DocumentCategory>("OTHER");
  const [visibleToFamily, setVisibleToFamily] = useState(true);
  const [confirmDoc, setConfirmDoc] = useState<StoredDocument | null>(null);

  const canUpload = can("document.create");
  const canUpdate = can("document.update");
  const canDelete = can("document.delete");

  const queryKey = ["student-documents", schoolId, studentId];
  const { data: docs, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => studentsApi.documents(studentId),
  });

  const upload = useMutation({
    mutationFn: (file: File) => studentsApi.uploadDocument(studentId, file, { category, visibleToFamily }),
    onSuccess: () => {
      toast.success("Document uploaded");
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleShare = useMutation({
    mutationFn: ({ id, visible }: { id: string; visible: boolean }) =>
      documentsApi.update(id, { visibleToFamily: visible }),
    onSuccess: () => {
      toast.success("Sharing preference updated");
      qc.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => documentsApi.del(id),
    onSuccess: () => {
      toast.success("Document removed");
      setConfirmDoc(null);
      qc.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Documents</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            {canUpload ? "PDF, PNG, JPEG, WebP, DOCX, XLSX, or PPTX up to 10 MB." : "Records the school has shared with you."}
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {canUpload && (
          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-canvas p-3.5">
            <FormField label="Category" className="min-w-[170px]">
              <NativeSelect
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                options={DOCUMENT_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
              />
            </FormField>

            <label className="flex h-9 items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={visibleToFamily}
                onChange={(e) => setVisibleToFamily(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              Visible to student &amp; guardians
            </label>

            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = ""; // let the same file be picked again after a failed upload
              }}
            />
            <Button
              type="button"
              size="sm"
              loading={upload.isPending}
              onClick={() => fileRef.current?.click()}
              className="ml-auto"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload file
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-12 rounded-md bg-muted" />
            <div className="h-12 rounded-md bg-muted" />
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : !docs?.length ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No documents"
            description={canUpload ? "Upload birth certificates, IDs, or medical records above." : "No shared records have been uploaded yet."}
          />
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {docs.map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground truncate">{doc.name}</span>
                    {doc.category && <Badge variant="neutral">{CATEGORY_LABEL[doc.category]}</Badge>}
                    {canUpdate && (
                      <Badge variant={doc.visibleToFamily ? "success" : "warning"}>
                        {doc.visibleToFamily ? "Shared with family" : "Staff only"}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {formatBytes(doc.size)} · Uploaded {formatDate(doc.createdAt)}
                    {doc.uploadedBy?.email ? ` by ${doc.uploadedBy.email}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => void documentsApi.download(doc.id).catch((e: Error) => toast.error(e.message))}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  {canUpdate && (
                    <Button
                      size="xs"
                      variant="ghost"
                      title={doc.visibleToFamily ? "Hide from family" : "Share with family"}
                      onClick={() => toggleShare.mutate({ id: doc.id, visible: !doc.visibleToFamily })}
                    >
                      {doc.visibleToFamily ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      size="xs"
                      variant="ghost"
                      className="text-danger hover:bg-danger-soft"
                      onClick={() => setConfirmDoc(doc)}
                      aria-label={`Remove ${doc.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={!!confirmDoc}
        onOpenChange={(o) => !o && setConfirmDoc(null)}
        title="Remove student document?"
        description={`"${confirmDoc?.name ?? ""}" will be removed from the student record.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => confirmDoc && remove.mutate(confirmDoc.id)}
      />
    </Card>
  );
}

export function AssignmentUploadButton({
  assignmentId,
  disabled,
  onUploaded,
}: {
  assignmentId: string;
  disabled?: boolean;
  onUploaded: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: (file: File) => assignmentsApi.uploadDocument(assignmentId, file),
    onSuccess: () => {
      toast.success("Attachment added");
      if (ref.current) ref.current.value = "";
      onUploaded();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <>
      <input
        ref={ref}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload.mutate(f);
          e.target.value = ""; // let the same file be picked again after a failed upload
        }}
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={disabled}
        loading={upload.isPending}
        onClick={() => ref.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        Attach worksheet
      </Button>
    </>
  );
}
