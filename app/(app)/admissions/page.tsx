import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { AdmissionsBoard } from "@/features/admissions/AdmissionsBoard";

export const metadata = { title: "Admissions" };

export default function Page() {
  return (
    <RequirePermission permission="admission.list">
      <Suspense fallback={<PageSkeleton />}>
        <AdmissionsBoard />
      </Suspense>
    </RequirePermission>
  );
}
