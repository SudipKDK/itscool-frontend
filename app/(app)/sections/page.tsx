"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Layers, Plus, Trash2 } from "lucide-react";
import { api, academicApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function SectionsPage() {
  return (
    <RequirePermission permission="classroom.list">
      <SectionsContent />
    </RequirePermission>
  );
}

function SectionsContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [yearId, setYearId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; label: string } | null>(null);

  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const grades = useQuery({ queryKey: ["grades", schoolId], queryFn: () => academicApi.listGrades() });
  const rooms = useQuery({ queryKey: ["rooms", schoolId], queryFn: () => academicApi.listRooms() });
  const teachers = useQuery({
    queryKey: ["teachers-select", schoolId],
    enabled: can("teacher.list"),
    queryFn: () => api.listAll((page) => teachersApi.list({ pageSize: 100, page, isActive: true })),
  });

  const sections = useQuery({
    queryKey: ["sections", schoolId, yearId, gradeId],
    queryFn: () =>
      academicApi.listSections({
        ...(yearId && { academicYearId: yearId }),
        ...(gradeId && { gradeId }),
      }),
  });

  const del = useMutation({
    mutationFn: (id: string) => academicApi.deleteSection(id),
    onSuccess: () => {
      toast.success("Section deleted");
      setConfirmDelete(null);
      qc.invalidateQueries({ queryKey: ["sections", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sections"
        subtitle="Manage classes by academic year and grade level."
        actions={
          can("classroom.create") && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New section
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Academic year" className="min-w-[180px]">
            <NativeSelect
              value={yearId}
              onChange={(e) => setYearId(e.target.value)}
              placeholder="All academic years"
              options={(years.data ?? []).map((y) => ({
                value: y.id,
                label: `${y.name}${y.isCurrent ? " (current)" : ""}`,
              }))}
            />
          </FormField>
          <FormField label="Grade" className="min-w-[160px]">
            <NativeSelect
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
              placeholder="All grades"
              options={(grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
          </FormField>
        </CardContent>
      </Card>

      {sections.isLoading ? (
        <TableSkeleton />
      ) : sections.error ? (
        <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />
      ) : !sections.data?.length ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No sections found"
          description="Create sections under your grades and academic years to assign subjects and enroll students."
          action={
            can("classroom.create") ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create section
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Class</TableHead>
                <TableHead>Academic year</TableHead>
                <TableHead>Class teacher</TableHead>
                <TableHead>Room</TableHead>
                <TableHead className="text-right">Enrolled</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sections.data.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">
                    <Link href={`/sections/${s.id}`} className="text-foreground hover:text-primary hover:underline">
                      {s.grade.name} – {s.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="text-secondary">{s.academicYear.name}</span>
                    {s.academicYear.isCurrent && (
                      <Badge variant="success" className="ml-2">
                        Current
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-secondary">{s.classTeacher?.user.email ?? "—"}</TableCell>
                  <TableCell className="text-secondary">{s.room?.name ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s._count.enrollments}
                    {s.capacity ? ` / ${s.capacity}` : ""}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button asChild size="xs" variant="outline">
                        <Link href={`/sections/${s.id}`}>Open</Link>
                      </Button>
                      {can("classroom.delete") && (
                        <Button
                          aria-label={`Delete ${s.grade.name} – ${s.name}`}
                          size="xs"
                          variant="ghost"
                          className="text-danger hover:bg-danger-soft"
                          onClick={() => setConfirmDelete({ id: s.id, label: `${s.grade.name} – ${s.name}` })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {createOpen && (
        <CreateSectionDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          years={years.data ?? []}
          grades={grades.data ?? []}
          rooms={rooms.data ?? []}
          teachers={teachers.data?.data ?? []}
          onCreated={() => qc.invalidateQueries({ queryKey: ["sections", schoolId] })}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.label ?? ""}?`}
        description="Sections with enrollment or attendance history cannot be deleted."
        confirmLabel="Delete"
        loading={del.isPending}
        onConfirm={() => confirmDelete && del.mutate(confirmDelete.id)}
      />
    </div>
  );
}

function CreateSectionDialog({
  open,
  onOpenChange,
  years,
  grades,
  rooms,
  teachers,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  years: { id: string; name: string; isCurrent: boolean }[];
  grades: { id: string; name: string }[];
  rooms: { id: string; name: string }[];
  teachers: { id: string; user: { email: string } }[];
  onCreated: () => void;
}) {
  const defaultYear = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";
  const [academicYearId, setAcademicYearId] = useState(defaultYear);
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [classTeacherId, setClassTeacherId] = useState("");
  const [roomId, setRoomId] = useState("");

  const create = useMutation({
    mutationFn: () =>
      academicApi.createSection({
        academicYearId,
        gradeId,
        name,
        capacity: capacity ? Number(capacity) : null,
        classTeacherId: classTeacherId || null,
        roomId: roomId || null,
      }),
    onSuccess: () => {
      toast.success("Section created");
      onCreated();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Create section</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Academic year" required>
              <NativeSelect
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                required
                options={years.map((y) => ({ value: y.id, label: y.name }))}
              />
            </FormField>
            <FormField label="Grade" required>
              <NativeSelect
                value={gradeId}
                onChange={(e) => setGradeId(e.target.value)}
                required
                options={grades.map((g) => ({ value: g.id, label: g.name }))}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Section name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="A" required />
            </FormField>
            <FormField label="Capacity (optional)">
              <Input type="number" min={1} max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="35" />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Class teacher (optional)">
              <NativeSelect
                value={classTeacherId}
                onChange={(e) => setClassTeacherId(e.target.value)}
                placeholder="Unassigned"
                options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
              />
            </FormField>
            <FormField label="Homeroom (optional)">
              <NativeSelect
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="No room"
                options={rooms.map((r) => ({ value: r.id, label: r.name }))}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create section
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
