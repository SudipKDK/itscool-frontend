"use client";

import { useQuery } from "@tanstack/react-query";
import { UserX } from "lucide-react";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Card, ErrorState, PageHeader, PageSkeleton, StatusPage } from "@/components/ui";
import { AttendanceHistoryPanel } from "@/components/shared/AttendanceHistory";
import { ReportCardsPanel } from "@/components/shared/ReportCardsPanel";
import { HomeworkPanel } from "@/components/shared/HomeworkPanel";
import { FeeStatementPanel } from "@/components/shared/FeeStatementPanel";
import { StudentDocumentsPanel } from "@/components/shared/DocumentsPanel";
import { WeekGrid } from "@/components/shared/WeekGrid";
import { useFamily } from "./useFamily";
import type { PortalSection } from "./sections";

/** One part of the family portal as its own page: the student's own, or the guardian's chosen child's. */
export function MySection({ section, title }: { section: PortalSection; title: string }) {
  const { can } = useAuth();
  const { isStudent, child, loading, error, refetch } = useFamily();

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!child) {
    return (
      <StatusPage
        icon={<UserX className="h-6 w-6" />}
        title={isStudent ? "Your student record isn't linked yet" : "No children linked to your account"}
        description="Ask the school office to link your account."
      />
    );
  }

  const id = child.id;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={title} subtitle={`${child.name}${child.className ? ` · ${child.className}` : ""}`} />
      {section === "homework" && <HomeworkPanel key={id} studentId={id} canSubmit={isStudent && can("assignment.submit")} />}
      {section === "results" && <ReportCardsPanel key={id} studentId={id} />}
      {section === "attendance" && <AttendanceHistoryPanel key={id} studentId={id} />}
      {section === "fees" && <FeeStatementPanel key={id} studentId={id} />}
      {section === "timetable" && <Timetable key={id} studentId={id} />}
      {section === "documents" && <StudentDocumentsPanel key={id} studentId={id} />}
    </div>
  );
}

function Timetable({ studentId }: { studentId: string }) {
  const { schoolId } = useAuth();
  const timetable = useQuery({ queryKey: ["student-timetable", schoolId, studentId], queryFn: () => studentsApi.timetable(studentId) });
  if (timetable.isLoading) return <div className="h-56 animate-pulse rounded-lg border border-border bg-surface" />;
  return (
    <Card className="p-4">
      {timetable.error ? <ErrorState error={timetable.error} onRetry={() => void timetable.refetch()} /> : <WeekGrid entries={timetable.data ?? []} mode="section" emptyText="No timetable published yet." />}
    </Card>
  );
}
