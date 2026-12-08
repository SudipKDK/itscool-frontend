import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { PlatformOverview } from "@/features/platform/PlatformHome";

export const metadata = { title: "Platform" };

export default function Page() {
  return (
    <RequirePermission superAdminOnly>
      <Suspense fallback={<PageSkeleton />}>
        <PlatformOverview />
      </Suspense>
    </RequirePermission>
  );
}
