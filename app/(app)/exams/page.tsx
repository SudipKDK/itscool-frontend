import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { ExamsList } from "@/features/exams/ExamsList";

export const metadata = { title: "Exams" };

export default function Page() {
  return (
    <RequirePermission permission="grade.list" module="exams">
      <Suspense fallback={<PageSkeleton />}>
        <ExamsList />
      </Suspense>
    </RequirePermission>
  );
}
