import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { FeeReports } from "@/features/fees/FeeReports";

export const metadata = { title: "Dues and collections" };

export default function Page() {
  return (
    <RequirePermission permission="fee.list" module="fees">
      <Suspense fallback={<PageSkeleton />}>
        <FeeReports />
      </Suspense>
    </RequirePermission>
  );
}
