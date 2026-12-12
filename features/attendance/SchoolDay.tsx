"use client";

import { useQuery } from "@tanstack/react-query";
import { attendanceApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, todayIso } from "@/lib/dates";
import { Input } from "@/components/ui";
import { AbsenteesPanel, AttendanceTodayPanel } from "@/features/dashboard/admin/panels";

/** The whole school on one day: which registers are in, and who is absent with whom to call. */
export function SchoolDay({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { schoolId, can } = useAuth();
  const daily = useQuery({ queryKey: ["attendance-daily", schoolId, date], queryFn: () => attendanceApi.dailyReport(date) });
  const absentees = useQuery({ queryKey: ["attendance-absentees", schoolId, date], queryFn: () => attendanceApi.absentees(date) });
  const isToday = date === todayIso();
  const day = isToday ? "today" : `on ${formatDate(`${date}T00:00:00`, "EEE d MMM")}`;

  return (
    <div className="space-y-4">
      <label className="block w-fit space-y-1">
        <span className="block text-xs font-medium text-foreground">Date</span>
        <Input type="date" value={date} max={todayIso()} onChange={(e) => e.target.value && onDate(e.target.value)} className="w-44" />
      </label>
      <div className="grid gap-6 lg:grid-cols-3">
        <AttendanceTodayPanel query={daily} canTake={can("attendance.create")} className="lg:col-span-2" title={`Registers ${day}`} date={isToday ? undefined : date} />
        <AbsenteesPanel query={absentees} anySubmitted={(daily.data ?? []).some((r) => r.status === "SUBMITTED")} title={`Absent ${day}`} />
      </div>
    </div>
  );
}
