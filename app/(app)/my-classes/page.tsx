"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { academicApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle, EmptyState, ErrorState, PageHeader, Button } from "@/components/ui";
import { WeekGrid } from "@/components/shared/WeekGrid";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function MyClassesPage() {
  return (
    <RequirePermission permission="classroom.read">
      <MyClassesContent />
    </RequirePermission>
  );
}

function MyClassesContent() {
  const { schoolId } = useAuth();
  const sections = useQuery({ queryKey: ["teacher-my-sections", schoolId], queryFn: () => teachersApi.mySections() });
  const timetable = useQuery({ queryKey: ["teacher-my-timetable", schoolId], queryFn: () => academicApi.myTimetable() });

  return (
    <div className="space-y-6">
      <PageHeader title="My classes" subtitle="Your assigned sections and weekly teaching schedule." />

      <Card>
        <CardHeader>
          <CardTitle>Assigned sections</CardTitle>
        </CardHeader>
        <CardContent>
          {sections.isLoading ? (
            <div className="h-24 rounded-md bg-muted animate-pulse" />
          ) : sections.error ? (
            <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />
          ) : !sections.data?.length ? (
            <EmptyState icon={<BookOpen className="h-5 w-5" />} title="No assigned sections" description="No sections are assigned to you in the current academic year." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sections.data.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border border-border bg-canvas p-4">
                  <div>
                    <Link href={`/sections/${s.id}`} className="text-sm font-medium text-foreground hover:text-primary hover:underline">
                      {s.grade.name} – {s.name}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                      {s._count.enrollments} students{s.room ? ` · ${s.room.name}` : ""}
                    </p>
                  </div>
                  <Button asChild size="xs" variant="outline">
                    <Link href={`/attendance?sectionId=${s.id}`}>Attendance</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My weekly schedule</CardTitle>
        </CardHeader>
        <CardContent>
          {timetable.isLoading ? (
            <div className="h-44 rounded-md bg-muted animate-pulse" />
          ) : timetable.error ? (
            <ErrorState error={timetable.error} onRetry={() => void timetable.refetch()} />
          ) : (
            <WeekGrid entries={timetable.data ?? []} mode="teacher" emptyText="No lessons scheduled for you yet." />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
