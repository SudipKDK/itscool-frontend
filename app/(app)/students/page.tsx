import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { TableSkeleton } from "@/components/ui";
import { StudentsList } from "@/features/students/StudentsList";

export const metadata = { title: "Students" };

export default function StudentsPage() {
  return (
    <RequirePermission permission="student.list">
      {/* useSearchParams needs a Suspense boundary for the static shell */}
      <Suspense fallback={<TableSkeleton />}>
        <StudentsList />
      </Suspense>
    </RequirePermission>
  );
}
