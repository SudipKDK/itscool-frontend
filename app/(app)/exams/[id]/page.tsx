import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { ExamDetail } from "@/features/exams/ExamDetail";

export const metadata = { title: "Exam" };

export default function Page() {
  return (
    <RequirePermission permission="grade.list" module="exams">
      <Suspense fallback={<PageSkeleton />}>
        <ExamDetail />
      </Suspense>
    </RequirePermission>
  );
}
