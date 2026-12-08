import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { AttendancePage } from "@/features/attendance/AttendancePage";

export const metadata = { title: "Attendance" };

export default function Page() {
  return (
    <RequirePermission anyOf={["attendance.create", "attendance.report", "attendance.list"]}>
      <Suspense fallback={<PageSkeleton />}>
        <AttendancePage />
      </Suspense>
    </RequirePermission>
  );
}
