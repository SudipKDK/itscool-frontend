"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Copy, Plus, Trash2 } from "lucide-react";
import { api, academicApi, enrollmentsApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePageTitle } from "@/lib/usePageTitle";
import { type Enrollment, type Section, type TimetableEntry } from "@/lib/types";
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
import { AddSubjectDialog, EditEnrollmentDialog, EditSectionDialog, PromoteDialog } from "@/features/sections/SectionDialogs";
import { AddLessonDialog, CloneTimetableDialog } from "@/features/sections/TimetableDialogs";
import { humanize } from "@/lib/utils";

export function SectionDetail() {
  const { id } = useParams<{ id: string }>();
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();

  const section = useQuery({
    queryKey: ["section", schoolId, id],
    queryFn: () => academicApi.getSection(id),
  });
  usePageTitle(section.data && `${section.data.grade.name} – ${section.data.name}`);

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
                            <Badge variant={statusBadgeVariant(e.status)}>{humanize(e.status)}</Badge>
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
          // Promotion moves a class into a later year, never sideways within this one.
          sections={(allSections.data ?? []).filter((s) => s.academicYear.startDate > sec.academicYear.startDate)}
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
          // Promotion moves a class into a later year, never sideways within this one.
          sections={(allSections.data ?? []).filter((s) => s.academicYear.startDate > sec.academicYear.startDate)}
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
                  aria-label="Remove subject"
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
