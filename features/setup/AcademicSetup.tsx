"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { academicApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ConfirmDialog, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { GradingScaleEditor } from "@/features/exams/GradingScaleEditor";
import { GradesTab } from "@/features/setup/GradesTab";
import { PeriodsTab } from "@/features/setup/PeriodsTab";
import { RoomsTab } from "@/features/setup/RoomsTab";
import { SubjectsTab } from "@/features/setup/SubjectsTab";
import { YearsTab } from "@/features/setup/YearsTab";

export function AcademicSetup() {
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
