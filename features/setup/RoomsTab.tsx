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

export function RoomsTab({
  rooms,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  rooms: { id: string; name: string; capacity: number | null }[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  // The same form adds a room or, after the pencil on a row, edits that one.
  const [editingId, setEditingId] = useState<string | null>(null);
  const reset = () => {
    setEditingId(null);
    setName("");
    setCapacity("");
  };
  const create = useMutation({
    mutationFn: () => (editingId ? academicApi.updateRoom(editingId, { name, capacity: capacity ? Number(capacity) : null }) : academicApi.createRoom({ name, capacity: capacity ? Number(capacity) : null })),
    onSuccess: () => {
      toast.success(editingId ? "Changes saved" : "Room added");
      reset();
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>{editingId ? "Edit room" : "Add room"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Room name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Room 101" required />
            </FormField>
            <FormField label="Capacity (optional)">
              <Input type="number" min={1} max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="40" />
            </FormField>
            <Button type="submit" className="w-full" loading={create.isPending}>
              {editingId ? (
                "Save changes"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add room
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
          <CardTitle>Rooms</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : error ? (
            <div className="p-5"><ErrorState error={error} onRetry={onRetry} /></div>
          ) : rooms.length === 0 ? (
            <div className="p-5"><EmptyState title="No rooms yet" description="Add classrooms or labs for timetable conflict detection." /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Capacity</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.capacity ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        aria-label={`Edit ${r.name}`}
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(r.id);
                          setName(r.name);
                          setCapacity(r.capacity?.toString() ?? "");
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        aria-label={`Delete ${r.name}`}
                        size="xs"
                        variant="ghost"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() =>
                          onDelete(`room "${r.name}"`, async () => {
                            await academicApi.deleteRoom(r.id);
                            toast.success("Room deleted");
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
