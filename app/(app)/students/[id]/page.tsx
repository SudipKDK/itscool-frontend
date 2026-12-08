import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { StudentProfile } from "@/features/students/StudentProfile";

export const metadata = { title: "Student" };

export default function StudentPage() {
  return (
    <RequirePermission permission="student.read">
      <Suspense fallback={<PageSkeleton />}>
        <StudentProfile />
      </Suspense>
    </RequirePermission>
  );
}
