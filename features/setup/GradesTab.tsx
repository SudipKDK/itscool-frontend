"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { academicApi } from "@/lib/api";
import {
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

export function GradesTab({
  grades,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  grades: { id: string; name: string; level: number }[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  // The same form adds a grade or, after the pencil on a row, edits that one.
  const [editingId, setEditingId] = useState<string | null>(null);
  const reset = () => {
    setEditingId(null);
    setName("");
    setLevel("");
  };
  const create = useMutation({
    mutationFn: () => (editingId ? academicApi.updateGrade(editingId, { name, level: Number(level) }) : academicApi.createGrade({ name, level: Number(level) })),
    onSuccess: () => {
      toast.success(editingId ? "Changes saved" : "Grade created");
      reset();
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>{editingId ? "Edit grade" : "Add grade level"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Grade name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Grade 8" required />
            </FormField>
            <FormField label="Level (0–100)" hint="Used for ordering & year-end promotions" required>
              <Input type="number" min={0} max={100} value={level} onChange={(e) => setLevel(e.target.value)} placeholder="8" required />
            </FormField>
            <Button type="submit" className="w-full" loading={create.isPending}>
              {editingId ? (
                "Save changes"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add grade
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
          <CardTitle>Grade levels</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : error ? (
            <div className="p-5"><ErrorState error={error} onRetry={onRetry} /></div>
          ) : grades.length === 0 ? (
            <div className="p-5"><EmptyState title="No grades yet" description="Add grade levels such as Grade 1, Grade 2, etc." /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Level</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grades.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="tabular-nums text-muted-foreground">{g.level}</TableCell>
                    <TableCell className="font-medium">{g.name}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        aria-label={`Edit ${g.name}`}
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(g.id);
                          setName(g.name);
                          setLevel(String(g.level));
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        aria-label={`Delete ${g.name}`}
                        size="xs"
                        variant="ghost"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() =>
                          onDelete(`grade "${g.name}"`, async () => {
                            await academicApi.deleteGrade(g.id);
                            toast.success("Grade deleted");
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
