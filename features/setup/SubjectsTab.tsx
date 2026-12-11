"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { academicApi } from "@/lib/api";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

export function SubjectsTab({
  subjects,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  subjects: { id: string; name: string; code: string | null }[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  // The same form adds a subject or, after the pencil on a row, edits that one.
  const [editingId, setEditingId] = useState<string | null>(null);
  const reset = () => {
    setEditingId(null);
    setName("");
    setCode("");
  };
  const create = useMutation({
    mutationFn: () => (editingId ? academicApi.updateSubject(editingId, { name, code: code.trim() || null }) : academicApi.createSubject({ name, code: code.trim() || null })),
    onSuccess: () => {
      toast.success(editingId ? "Changes saved" : "Subject added");
      reset();
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>{editingId ? "Edit subject" : "Add subject"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Subject name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mathematics" required />
            </FormField>
            <FormField label="Code (optional)" hint="Automatically uppercased">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MATH101" />
            </FormField>
            <Button type="submit" className="w-full" loading={create.isPending}>
              {editingId ? (
                "Save changes"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add subject
                </>
              )}
            </Button>
            {editingId && (
              <Button type="button" variant="ghost" className="w-full" onClick={reset}>
                Cancel
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Subjects</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : error ? (
            <div className="p-5"><ErrorState error={error} onRetry={onRetry} /></div>
          ) : subjects.length === 0 ? (
            <div className="p-5"><EmptyState title="No subjects yet" description="Add subjects taught across your school." /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.code ? <Badge variant="neutral">{s.code}</Badge> : "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        aria-label={`Edit ${s.name}`}
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(s.id);
                          setName(s.name);
                          setCode(s.code ?? "");
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        aria-label={`Delete ${s.name}`}
                        size="xs"
                        variant="ghost"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() =>
                          onDelete(`subject "${s.name}"`, async () => {
                            await academicApi.deleteSubject(s.id);
                            toast.success("Subject deleted");
                            onRefresh();
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
