"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { api, academicApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DAYS } from "@/lib/types";
import { Card, CardContent, EmptyState, ErrorState, FormField, NativeSelect, PageHeader } from "@/components/ui";
import { WeekGrid } from "@/components/shared/WeekGrid";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function TimetablePage() {
  return (
    <RequirePermission permission="timetable.list">
      <TimetableExplorer />
    </RequirePermission>
  );
}

function TimetableExplorer() {
  const { schoolId, can } = useAuth();
  const [by, setBy] = useState<"section" | "teacher" | "room">("section");
  const [targetId, setTargetId] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState("");

  const sections = useQuery({
    queryKey: ["sections", schoolId],
    enabled: can("classroom.list"),
    queryFn: () => academicApi.listSections(),
  });
  const teachers = useQuery({
    queryKey: ["teachers-tt", schoolId],
    enabled: can("teacher.list"),
    queryFn: () => api.listAll((page) => teachersApi.list({ pageSize: 100, page, isActive: true })),
  });
  const rooms = useQuery({
    queryKey: ["rooms", schoolId],
    enabled: can("classroom.list"),
    queryFn: () => academicApi.listRooms(),
  });

  const options =
    by === "section"
      ? (sections.data ?? []).map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name} (${s.academicYear.name})` }))
      : by === "teacher"
      ? (teachers.data?.data ?? []).map((t) => ({ value: t.id, label: t.user.email }))
      : (rooms.data ?? []).map((r) => ({ value: r.id, label: r.name }));

  const effectiveId = targetId && options.some((o) => o.value === targetId) ? targetId : options[0]?.value ?? "";

  const entries = useQuery({
    queryKey: ["timetable", schoolId, by, effectiveId, dayOfWeek],
    enabled: !!effectiveId,
    queryFn: () =>
      academicApi.listTimetable({
        ...(by === "section" && { sectionId: effectiveId }),
        ...(by === "teacher" && { teacherId: effectiveId }),
        ...(by === "room" && { roomId: effectiveId }),
        ...(dayOfWeek && { dayOfWeek }),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable"
        subtitle="The week for any class, teacher or room."
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="View by" className="min-w-[140px]">
            <NativeSelect
              value={by}
              onChange={(e) => {
                setBy(e.target.value as "section" | "teacher" | "room");
                setTargetId("");
              }}
              options={[
                { value: "section", label: "Section" },
                { value: "teacher", label: "Teacher" },
                { value: "room", label: "Room" },
              ]}
            />
          </FormField>

          <FormField label={by === "section" ? "Section" : by === "teacher" ? "Teacher" : "Room"} className="min-w-[240px] flex-1">
            <NativeSelect
              value={effectiveId}
              onChange={(e) => setTargetId(e.target.value)}
              placeholder={options.length ? undefined : "No items available"}
              options={options}
            />
          </FormField>

          <FormField label="Day filter" className="min-w-[150px]">
            <NativeSelect
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              placeholder="Full week"
              options={DAYS.map((d) => ({ value: d, label: d.charAt(0) + d.slice(1).toLowerCase() }))}
            />
          </FormField>
        </CardContent>
      </Card>

      {!effectiveId ? (
        <EmptyState icon={<CalendarClock className="h-5 w-5" />} title="Nothing selected" description="Create sections, teachers, or rooms first." />
      ) : entries.isLoading ? (
        <div className="h-56 rounded-lg border border-border bg-surface animate-pulse" />
      ) : entries.error ? (
        <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />
      ) : (
        <WeekGrid entries={entries.data ?? []} mode={by} />
      )}
    </div>
  );
}
