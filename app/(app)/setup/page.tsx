"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Trash2 } from "lucide-react";
import { academicApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, toInputDate } from "@/lib/dates";
import type { AcademicYear } from "@/lib/types";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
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
} from "@/components/ui";
import { GradingScaleEditor } from "@/features/exams/GradingScaleEditor";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function SetupPage() {
  return (
    <RequirePermission anyOf={["academicYear.create", "classroom.create", "subject.create", "timetable.create"]}>
      <SetupContent />
    </RequirePermission>
  );
}

function SetupContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();

  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const grades = useQuery({ queryKey: ["grades", schoolId], queryFn: () => academicApi.listGrades() });
  const subjects = useQuery({ queryKey: ["subjects", schoolId], queryFn: () => academicApi.listSubjects() });
  const rooms = useQuery({ queryKey: ["rooms", schoolId], queryFn: () => academicApi.listRooms() });
  const periods = useQuery({ queryKey: ["periods", schoolId], queryFn: () => academicApi.listPeriods() });

  const [confirmDelete, setConfirmDelete] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const runConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await confirmDelete.run();
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic setup"
        subtitle="Configure academic years, terms, grade levels, subjects, rooms, daily periods, and grading scale."
      />

      <Tabs defaultValue="years">
        <TabsList>
          <TabsTrigger value="years">Years &amp; terms</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
          <TabsTrigger value="subjects">Subjects</TabsTrigger>
          <TabsTrigger value="rooms">Rooms</TabsTrigger>
          <TabsTrigger value="periods">Daily periods</TabsTrigger>
          {can("grade.publish") && <TabsTrigger value="scale">Grading scale</TabsTrigger>}
        </TabsList>

        <TabsContent value="years">
          <YearsTab
            years={years.data ?? []}
            loading={years.isLoading}
            error={years.error}
            onRetry={() => void years.refetch()}
            onRefresh={() => qc.invalidateQueries({ queryKey: ["academic-years", schoolId] })}
            onDelete={(label, run) => setConfirmDelete({ label, run })}
          />
        </TabsContent>

        <TabsContent value="grades">
          <GradesTab
            grades={grades.data ?? []}
            loading={grades.isLoading}
            error={grades.error}
            onRetry={() => void grades.refetch()}
            onRefresh={() => qc.invalidateQueries({ queryKey: ["grades", schoolId] })}
            onDelete={(label, run) => setConfirmDelete({ label, run })}
          />
        </TabsContent>

        <TabsContent value="subjects">
          <SubjectsTab
            subjects={subjects.data ?? []}
            loading={subjects.isLoading}
            error={subjects.error}
            onRetry={() => void subjects.refetch()}
            onRefresh={() => qc.invalidateQueries({ queryKey: ["subjects", schoolId] })}
            onDelete={(label, run) => setConfirmDelete({ label, run })}
          />
        </TabsContent>

        <TabsContent value="rooms">
          <RoomsTab
            rooms={rooms.data ?? []}
            loading={rooms.isLoading}
            error={rooms.error}
            onRetry={() => void rooms.refetch()}
            onRefresh={() => qc.invalidateQueries({ queryKey: ["rooms", schoolId] })}
            onDelete={(label, run) => setConfirmDelete({ label, run })}
          />
        </TabsContent>

        <TabsContent value="periods">
          <PeriodsTab
            periods={periods.data ?? []}
            loading={periods.isLoading}
            error={periods.error}
            onRetry={() => void periods.refetch()}
            onRefresh={() => qc.invalidateQueries({ queryKey: ["periods", schoolId] })}
            onDelete={(label, run) => setConfirmDelete({ label, run })}
          />
        </TabsContent>

        {can("grade.publish") && (
          <TabsContent value="scale">
            <GradingScaleEditor />
          </TabsContent>
        )}
      </Tabs>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.label ?? ""}?`}
        description="This action cannot be undone. Records already in use by sections or timetables cannot be deleted."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={runConfirmDelete}
      />
    </div>
  );
}

function YearsTab({
  years,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  years: AcademicYear[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);
  const [termTarget, setTermTarget] = useState<AcademicYear | null>(null);
  const [termName, setTermName] = useState("");
  const [termStart, setTermStart] = useState("");
  const [termEnd, setTermEnd] = useState("");

  const createYear = useMutation({
    mutationFn: () => academicApi.createYear({ name, startDate, endDate, isCurrent }),
    onSuccess: () => {
      toast.success("Academic year created");
      setName("");
      setStartDate("");
      setEndDate("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setCurrent = useMutation({
    mutationFn: (id: string) => academicApi.setCurrentYear(id),
    onSuccess: () => {
      toast.success("Current academic year updated");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createTerm = useMutation({
    mutationFn: () => academicApi.createTerm(termTarget!.id, { name: termName, startDate: termStart, endDate: termEnd }),
    onSuccess: () => {
      toast.success("Term added");
      setTermTarget(null);
      setTermName("");
      setTermStart("");
      setTermEnd("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1 h-fit">
        <CardHeader>
          <CardTitle>Add academic year</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createYear.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="2026-2027" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start date" required>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </FormField>
              <FormField label="End date" required>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => setIsCurrent(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Set as current academic year
            </label>
            <Button type="submit" className="w-full" loading={createYear.isPending}>
              <Plus className="h-4 w-4" />
              Create year
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2 space-y-4">
        {loading ? (
          <div className="h-40 rounded-lg border border-border bg-surface animate-pulse" />
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : years.length === 0 ? (
          <EmptyState title="No academic years" description="Create your first academic year to start adding sections and terms." />
        ) : (
          years.map((y) => (
            <Card key={y.id}>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle>{y.name}</CardTitle>
                    {y.isCurrent && <Badge variant="success">Current</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {formatDate(y.startDate)} – {formatDate(y.endDate)} · {y._count?.sections ?? 0} section(s)
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {!y.isCurrent && (
                    <Button size="xs" variant="outline" loading={setCurrent.isPending} onClick={() => setCurrent.mutate(y.id)}>
                      <Check className="h-3.5 w-3.5" />
                      Set current
                    </Button>
                  )}
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setTermTarget(y);
                      setTermStart(toInputDate(y.startDate));
                      setTermEnd(toInputDate(y.endDate));
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add term
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="text-danger hover:bg-danger-soft"
                    onClick={() =>
                      onDelete(`year "${y.name}"`, async () => {
                        await academicApi.deleteYear(y.id);
                        toast.success("Academic year deleted");
                        onRefresh();
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {!y.terms?.length ? (
                  <p className="text-xs text-muted-foreground">No terms configured for this year.</p>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {y.terms.map((t) => (
                      <div key={t.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <span className="font-medium text-foreground">{t.name}</span>
                          <span className="ml-2 text-muted-foreground tabular-nums">
                            {formatDate(t.startDate)} – {formatDate(t.endDate)}
                          </span>
                        </div>
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-danger hover:bg-danger-soft"
                          onClick={() =>
                            onDelete(`term "${t.name}"`, async () => {
                              await academicApi.deleteTerm(y.id, t.id);
                              toast.success("Term deleted");
                              onRefresh();
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!termTarget} onOpenChange={(o) => !o && setTermTarget(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Add a term to {termTarget?.name}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTerm.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Term name" required>
              <Input value={termName} onChange={(e) => setTermName(e.target.value)} placeholder="Term 1" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start date" required>
                <Input type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)} required />
              </FormField>
              <FormField label="End date" required>
                <Input type="date" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} required />
              </FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTermTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={createTerm.isPending}>
                Add term
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GradesTab({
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
  const create = useMutation({
    mutationFn: () => academicApi.createGrade({ name, level: Number(level) }),
    onSuccess: () => {
      toast.success("Grade created");
      setName("");
      setLevel("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Add grade level</CardTitle>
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
              <Plus className="h-4 w-4" />
              Add grade
            </Button>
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

function SubjectsTab({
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
  const create = useMutation({
    mutationFn: () => academicApi.createSubject({ name, code: code.trim() || null }),
    onSuccess: () => {
      toast.success("Subject added");
      setName("");
      setCode("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Add subject</CardTitle>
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
              <Plus className="h-4 w-4" />
              Add subject
            </Button>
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

function RoomsTab({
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
  const create = useMutation({
    mutationFn: () => academicApi.createRoom({ name, capacity: capacity ? Number(capacity) : null }),
    onSuccess: () => {
      toast.success("Room added");
      setName("");
      setCapacity("");
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Add room</CardTitle>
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
              <Plus className="h-4 w-4" />
              Add room
            </Button>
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

function PeriodsTab({
  periods,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  periods: { id: string; name: string; startTime: string; endTime: string; sortOrder: number; isBreak: boolean }[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [sortOrder, setSortOrder] = useState(String((periods.at(-1)?.sortOrder ?? 0) + 1));
  const [isBreak, setIsBreak] = useState(false);

  const create = useMutation({
    mutationFn: () =>
      academicApi.createPeriod({ name, startTime, endTime, sortOrder: Number(sortOrder), isBreak }),
    onSuccess: () => {
      toast.success("Period added");
      setName("");
      setSortOrder(String(Number(sortOrder) + 1));
      setIsBreak(false);
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Add period slot</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Period 1" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start (HH:mm)" required>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </FormField>
              <FormField label="End (HH:mm)" required>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </FormField>
            </div>
            <FormField label="Sort order" required>
              <Input type="number" min={0} max={100} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} required />
            </FormField>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input type="checkbox" checked={isBreak} onChange={(e) => setIsBreak(e.target.checked)} className="h-4 w-4 accent-primary" />
              Break slot (cannot schedule classes)
            </label>
            <Button type="submit" className="w-full" loading={create.isPending}>
              <Plus className="h-4 w-4" />
              Add period
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Daily periods</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : error ? (
            <div className="p-5"><ErrorState error={error} onRetry={onRetry} /></div>
          ) : periods.length === 0 ? (
            <div className="p-5"><EmptyState title="No periods defined" description="Define standard bell periods to speed up timetable creation." /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="tabular-nums text-muted-foreground">{p.sortOrder}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {p.startTime} – {p.endTime}
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.isBreak ? "warning" : "neutral"}>{p.isBreak ? "Break" : "Class"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="xs"
                        variant="ghost"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() =>
                          onDelete(`period "${p.name}"`, async () => {
                            await academicApi.deletePeriod(p.id);
                            toast.success("Period deleted");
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

