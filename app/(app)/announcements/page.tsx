import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { Notices } from "@/features/communication/Notices";

export const metadata = { title: "Notices" };

export default function Page() {
  return (
    <RequirePermission permission="announcement.list">
      <Suspense fallback={<PageSkeleton />}>
        <Notices />
      </Suspense>
    </RequirePermission>
  );
}
