"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Copy, Plus, Trash2 } from "lucide-react";
import { api, academicApi, enrollmentsApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DAYS, ENROLLMENT_STATUSES, type Enrollment, type EnrollmentStatus, type Section, type TimetableEntry } from "@/lib/types";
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
  NativeSelect,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  statusBadgeVariant,
} from "@/components/ui";
import { WeekGrid } from "@/components/shared/WeekGrid";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function SectionDetailPage() {
  return (
    <RequirePermission permission="classroom.read">
      <SectionDetailContent />
    </RequirePermission>
  );
}

function SectionDetailContent() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();

  const section = useQuery({
    queryKey: ["section", schoolId, id],
    queryFn: () => academicApi.getSection(id),
  });

  const roster = useQuery({
    queryKey: ["enrollments", schoolId, "section", id],
    enabled: can("enrollment.list"),
    queryFn: () => api.listAll((page) => enrollmentsApi.list({ sectionId: id, pageSize: 100, page })),
  });

  const timetable = useQuery({
    queryKey: ["timetable", schoolId, "section", id],
    enabled: can("timetable.list"),
    queryFn: () => academicApi.listTimetable({ sectionId: id }),
  });

  const allSections = useQuery({
    queryKey: ["sections", schoolId],
    enabled: can("classroom.list"),
    queryFn: () => academicApi.listSections(),
  });

  const subjects = useQuery({
    queryKey: ["subjects", schoolId],
    enabled: can("subject.list"),
    queryFn: () => academicApi.listSubjects(),
  });

  const teachers = useQuery({
    queryKey: ["teachers-all", schoolId],
    enabled: can("teacher.list"),
    queryFn: () => api.listAll((page) => teachersApi.list({ pageSize: 100, page, isActive: true })),
  });

  const rooms = useQuery({
    queryKey: ["rooms", schoolId],
    enabled: can("classroom.list"),
    queryFn: () => academicApi.listRooms(),
  });

  const periods = useQuery({
    queryKey: ["periods", schoolId],
    enabled: can("timetable.list"),
    queryFn: () => academicApi.listPeriods(),
  });

  const [editOpen, setEditOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [editEnrollment, setEditEnrollment] = useState<Enrollment | null>(null);
  const [deleteLesson, setDeleteLesson] = useState<TimetableEntry | null>(null);

  const removeLesson = useMutation({
    mutationFn: (entryId: string) => academicApi.deleteTimetableEntry(entryId),
    onSuccess: () => {
      toast.success("Lesson removed");
      setDeleteLesson(null);
      qc.invalidateQueries({ queryKey: ["timetable", schoolId, "section", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (section.isLoading) return <div className="h-64 rounded-lg border border-border bg-surface animate-pulse" />;
  if (section.error || !section.data) return <ErrorState error={section.error ?? "Section not found"} onRetry={() => void section.refetch()} />;

  const sec = section.data;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link href="/sections" className="hover:text-primary">← All sections</Link>}
        title={`${sec.grade.name} – ${sec.name}`}
        subtitle={[
          sec.academicYear.name,
          sec.classTeacher ? `Class teacher: ${sec.classTeacher.user.email}` : "No class teacher",
          sec.room ? `Room ${sec.room.name}` : null,
          `${sec._count.enrollments}${sec.capacity ? ` / ${sec.capacity}` : ""} students`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap gap-2">
            {can("attendance.create") && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/attendance?sectionId=${sec.id}`}>Take attendance</Link>
              </Button>
            )}
            {can("classroom.update") && (
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                Edit section
              </Button>
            )}
          </div>
        }
      />

      <Tabs defaultValue="subjects">
        <TabsList>
          <TabsTrigger value="subjects">Subjects and teachers ({sec.classSubjects?.length ?? 0})</TabsTrigger>
          {can("enrollment.list") && <TabsTrigger value="roster">Roster ({roster.data?.data.length ?? 0})</TabsTrigger>}
          {can("timetable.list") && <TabsTrigger value="timetable">Weekly timetable</TabsTrigger>}
        </TabsList>

        {/* Subjects */}
        <TabsContent value="subjects">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Class subjects</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Assign subjects and subject teachers for this section.
                </p>
              </div>
              {can("classroom.update") && (
                <Button size="sm" onClick={() => setAddSubjectOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Add subject
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {!sec.classSubjects?.length ? (
                <div className="p-5">
                  <EmptyState title="No subjects assigned" description="Add subjects to build the timetable and enable mark entry." />
                </div>
              ) : (
                <ClassSubjectsTable
                  section={sec}
                  teachers={teachers.data?.data ?? []}
                  canEdit={can("classroom.update")}
                  onChanged={() => qc.invalidateQueries({ queryKey: ["section", schoolId, id] })}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Roster */}
        {can("enrollment.list") && (
          <TabsContent value="roster">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Student roster</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Students enrolled in this section</p>
                </div>
                {can("enrollment.create") && (
                  <Button size="sm" variant="outline" onClick={() => setPromoteOpen(true)}>
                    <ArrowRightLeft className="h-4 w-4" />
                    Promote to next year
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {roster.isLoading ? (
                  <div className="p-5 h-32 animate-pulse bg-muted/40" />
                ) : !roster.data?.data.length ? (
                  <div className="p-5">
                    <EmptyState title="No students enrolled" description="Enroll students from the Students or Enrollments page." />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Roll #</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Admission #</TableHead>
                        <TableHead>Status</TableHead>
                        {can("enrollment.update") && <TableHead className="text-right">Action</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {roster.data.data.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="tabular-nums text-muted-foreground">{e.rollNumber ?? "—"}</TableCell>
                          <TableCell className="font-medium">
                            <Link href={`/students/${e.student.id}`} className="text-foreground hover:text-primary hover:underline">
                              {e.student.firstName} {e.student.lastName}
                            </Link>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-secondary">{e.student.admissionNumber ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={statusBadgeVariant(e.status)}>{e.status}</Badge>
                          </TableCell>
                          {can("enrollment.update") && (
                            <TableCell className="text-right">
                              <Button size="xs" variant="outline" onClick={() => setEditEnrollment(e)}>
                                Edit / Transfer
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Timetable */}
        {can("timetable.list") && (
          <TabsContent value="timetable">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Weekly schedule</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Automatic overlap detection for section, teacher, and room</p>
                </div>
                {can("timetable.create") && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setCloneOpen(true)}>
                      <Copy className="h-3.5 w-3.5" />
                      Copy from section
                    </Button>
                    <Button size="sm" onClick={() => setAddLessonOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Add lesson
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <WeekGrid
                  entries={timetable.data ?? []}
                  mode="section"
                  onDelete={can("timetable.delete") ? (entry) => setDeleteLesson(entry) : undefined}
                />
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {editOpen && (
        <EditSectionDialog
          section={sec}
          rooms={rooms.data ?? []}
          teachers={teachers.data?.data ?? []}
          onClose={() => setEditOpen(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["section", schoolId, id] })}
        />
      )}

      {addSubjectOpen && (
        <AddSubjectDialog
          section={sec}
          subjects={subjects.data ?? []}
          teachers={teachers.data?.data ?? []}
          onClose={() => setAddSubjectOpen(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["section", schoolId, id] })}
        />
      )}

      {addLessonOpen && (
        <AddLessonDialog
          section={sec}
          periods={periods.data ?? []}
          rooms={rooms.data ?? []}
          onClose={() => setAddLessonOpen(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["timetable", schoolId, "section", id] })}
        />
      )}

      {cloneOpen && (
        <CloneTimetableDialog
          toSectionId={sec.id}
          sections={(allSections.data ?? []).filter((s) => s.id !== sec.id)}
          onClose={() => setCloneOpen(false)}
          onCloned={() => {
            qc.invalidateQueries({ queryKey: ["section", schoolId, id] });
            qc.invalidateQueries({ queryKey: ["timetable", schoolId, "section", id] });
          }}
        />
      )}

      {promoteOpen && (
        <PromoteDialog
          fromSection={sec}
          sections={(allSections.data ?? []).filter((s) => s.id !== sec.id)}
          roster={roster.data?.data ?? []}
          onClose={() => setPromoteOpen(false)}
          onPromoted={() => {
            qc.invalidateQueries({ queryKey: ["section", schoolId, id] });
            qc.invalidateQueries({ queryKey: ["enrollments", schoolId, "section", id] });
          }}
        />
      )}

      {editEnrollment && (
        <EditEnrollmentDialog
          enrollment={editEnrollment}
          sameYearSections={(allSections.data ?? []).filter((s) => s.academicYear.id === sec.academicYear.id)}
          onClose={() => setEditEnrollment(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["enrollments", schoolId, "section", id] })}
        />
      )}

      <ConfirmDialog
        open={!!deleteLesson}
        onOpenChange={(o) => !o && setDeleteLesson(null)}
        title="Remove timetable lesson?"
        description={
          deleteLesson
            ? `Remove ${deleteLesson.classSubject.subject.name} (${deleteLesson.dayOfWeek} ${deleteLesson.startTime}–${deleteLesson.endTime})?`
            : ""
        }
        confirmLabel="Remove"
        loading={removeLesson.isPending}
        onConfirm={() => deleteLesson && removeLesson.mutate(deleteLesson.id)}
      />
    </div>
  );
}

function ClassSubjectsTable({
  section,
  teachers,
  canEdit,
  onChanged,
}: {
  section: Section;
  teachers: { id: string; user: { email: string } }[];
  canEdit: boolean;
  onChanged: () => void;
}) {
  const assign = useMutation({
    mutationFn: ({ csId, teacherId }: { csId: string; teacherId: string | null }) =>
      academicApi.updateClassSubject(section.id, csId, teacherId),
    onSuccess: () => {
      toast.success("Subject teacher updated");
      onChanged();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (csId: string) => academicApi.deleteClassSubject(section.id, csId),
    onSuccess: () => {
      toast.success("Subject removed from section");
      onChanged();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Subject</TableHead>
          <TableHead>Code</TableHead>
          <TableHead>Assigned teacher</TableHead>
          {canEdit && <TableHead className="text-right">Remove</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {(section.classSubjects ?? []).map((cs) => (
          <TableRow key={cs.id}>
            <TableCell className="font-medium">{cs.subject.name}</TableCell>
            <TableCell>{cs.subject.code ? <Badge variant="neutral">{cs.subject.code}</Badge> : "—"}</TableCell>
            <TableCell>
              {canEdit ? (
                <NativeSelect
                  value={cs.teacher?.id ?? ""}
                  onChange={(e) => assign.mutate({ csId: cs.id, teacherId: e.target.value || null })}
                  placeholder="Unassigned"
                  options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
                  className="max-w-xs"
                />
              ) : (
                <span className="text-secondary">{cs.teacher?.user.email ?? "Unassigned"}</span>
              )}
            </TableCell>
            {canEdit && (
              <TableCell className="text-right">
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-danger hover:bg-danger-soft"
                  onClick={() => remove.mutate(cs.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function EditSectionDialog({
  section,
  rooms,
  teachers,
  onClose,
  onSaved,
}: {
  section: Section;
  rooms: { id: string; name: string }[];
  teachers: { id: string; user: { email: string } }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(section.name);
  const [capacity, setCapacity] = useState(section.capacity ? String(section.capacity) : "");
  const [classTeacherId, setClassTeacherId] = useState(section.classTeacher?.id ?? "");
  const [roomId, setRoomId] = useState(section.room?.id ?? "");

  const save = useMutation({
    mutationFn: () =>
      academicApi.updateSection(section.id, {
        name,
        capacity: capacity ? Number(capacity) : null,
        classTeacherId: classTeacherId || null,
        roomId: roomId || null,
      }),
    onSuccess: () => {
      toast.success("Section updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Edit section</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </FormField>
            <FormField label="Capacity">
              <Input type="number" min={1} max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Class teacher">
            <NativeSelect
              value={classTeacherId}
              onChange={(e) => setClassTeacherId(e.target.value)}
              placeholder="Unassigned"
              options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
            />
          </FormField>
          <FormField label="Room">
            <NativeSelect
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="No room"
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
            />
          </FormField>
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

function AddSubjectDialog({
  section,
  subjects,
  teachers,
  onClose,
  onSaved,
}: {
  section: Section;
  subjects: { id: string; name: string }[];
  teachers: { id: string; user: { email: string } }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const assignedIds = new Set((section.classSubjects ?? []).map((cs) => cs.subject.id));
  const available = subjects.filter((s) => !assignedIds.has(s.id));
  const [subjectId, setSubjectId] = useState(available[0]?.id ?? "");
  const [teacherId, setTeacherId] = useState("");

  const add = useMutation({
    mutationFn: () => academicApi.addClassSubject(section.id, { subjectId, teacherId: teacherId || null }),
    onSuccess: () => {
      toast.success("Subject added to section");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add subject to section</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Subject" required>
            <NativeSelect
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              required
              placeholder={available.length ? undefined : "All subjects already assigned"}
              options={available.map((s) => ({ value: s.id, label: s.name }))}
            />
          </FormField>
          <FormField label="Teacher (optional)">
            <NativeSelect
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              placeholder="Unassigned"
              options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!subjectId} loading={add.isPending}>
              Add subject
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddLessonDialog({
  section,
  periods,
  rooms,
  onClose,
  onSaved,
}: {
  section: Section;
  periods: { id: string; name: string; startTime: string; endTime: string; isBreak: boolean }[];
  rooms: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const classSubjects = section.classSubjects ?? [];
  const bookablePeriods = periods.filter((p) => !p.isBreak);
  const [classSubjectId, setClassSubjectId] = useState(classSubjects[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = useState("MONDAY");
  const [usePeriod, setUsePeriod] = useState(bookablePeriods.length > 0);
  const [periodId, setPeriodId] = useState(bookablePeriods[0]?.id ?? "");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [roomId, setRoomId] = useState(section.room?.id ?? "");

  const create = useMutation({
    mutationFn: () =>
      academicApi.createTimetableEntry({
        classSubjectId,
        dayOfWeek,
        ...(usePeriod ? { periodId } : { startTime, endTime }),
        roomId: roomId || null,
      }),
    onSuccess: () => {
      toast.success("Lesson added");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Schedule timetable lesson</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Class subject" required>
            <NativeSelect
              value={classSubjectId}
              onChange={(e) => setClassSubjectId(e.target.value)}
              required
              placeholder={classSubjects.length ? undefined : "Add subjects to this section first"}
              options={classSubjects.map((cs) => ({
                value: cs.id,
                label: `${cs.subject.name}${cs.teacher ? ` (${cs.teacher.user.email})` : ""}`,
              }))}
            />
          </FormField>

          <FormField label="Day of week" required>
            <NativeSelect
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              options={DAYS.map((d) => ({ value: d, label: d }))}
            />
          </FormField>

          {bookablePeriods.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={usePeriod}
                onChange={(e) => setUsePeriod(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Use defined bell period
            </label>
          )}

          {usePeriod && bookablePeriods.length > 0 ? (
            <FormField label="Period" required>
              <NativeSelect
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
                options={bookablePeriods.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.startTime}–${p.endTime})`,
                }))}
              />
            </FormField>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start time" required>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </FormField>
              <FormField label="End time" required>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </FormField>
            </div>
          )}

          <FormField label="Room (optional)">
            <NativeSelect
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="No room"
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!classSubjectId} loading={create.isPending}>
              Schedule
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CloneTimetableDialog({
  toSectionId,
  sections,
  onClose,
  onCloned,
}: {
  toSectionId: string;
  sections: Section[];
  onClose: () => void;
  onCloned: () => void;
}) {
  const [fromSectionId, setFromSectionId] = useState(sections[0]?.id ?? "");
  const [replace, setReplace] = useState(false);

  const clone = useMutation({
    mutationFn: () => academicApi.cloneTimetable({ fromSectionId, toSectionId, replace }),
    onSuccess: (res) => {
      toast.success(`Copied ${res.lessons} lessons (${res.subjectsAdded} subjects added)`);
      onCloned();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Copy timetable from another section</DialogTitle>
          <DialogDescription>
            Copies all lessons and missing subjects all-or-nothing through the conflict engine.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            clone.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Source section" required>
            <NativeSelect
              value={fromSectionId}
              onChange={(e) => setFromSectionId(e.target.value)}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Replace existing lessons in this section
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!fromSectionId} loading={clone.isPending}>
              Clone timetable
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PromoteDialog({
  fromSection,
  sections,
  roster,
  onClose,
  onPromoted,
}: {
  fromSection: Section;
  sections: Section[];
  roster: Enrollment[];
  onClose: () => void;
  onPromoted: () => void;
}) {
  const [toSectionId, setToSectionId] = useState(sections[0]?.id ?? "");
  const [outcome, setOutcome] = useState<"PROMOTED" | "REPEATED">("PROMOTED");

  const activeCount = roster.filter((r) => r.status === "ACTIVE").length;

  const promote = useMutation({
    mutationFn: () => enrollmentsApi.promote({ fromSectionId: fromSection.id, toSectionId, outcome }),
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
          <DialogTitle>Promote / move active students</DialogTitle>
          <DialogDescription>
            Moves all {activeCount} active student(s) in {fromSection.grade.name} – {fromSection.name} to a section in a later academic year.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            promote.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Target section" required>
            <NativeSelect
              value={toSectionId}
              onChange={(e) => setToSectionId(e.target.value)}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Source enrollment outcome" required>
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
            <Button type="submit" disabled={!toSectionId || activeCount === 0} loading={promote.isPending}>
              Promote {activeCount} student(s)
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditEnrollmentDialog({
  enrollment,
  sameYearSections,
  onClose,
  onSaved,
}: {
  enrollment: Enrollment;
  sameYearSections: Section[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [sectionId, setSectionId] = useState(enrollment.section.id);
  const [rollNumber, setRollNumber] = useState(enrollment.rollNumber ?? "");
  const [status, setStatus] = useState<EnrollmentStatus>(enrollment.status);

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
          <DialogDescription>Transfer within the same year, change roll number, or update status.</DialogDescription>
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
            <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="e.g. 12" />
          </FormField>
          <FormField label="Status">
            <NativeSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
              options={ENROLLMENT_STATUSES.map((s) => ({ value: s, label: s }))}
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
