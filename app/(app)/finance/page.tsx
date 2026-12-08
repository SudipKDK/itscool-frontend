import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { InvoicesList } from "@/features/fees/InvoicesList";

export const metadata = { title: "Fees" };

export default function Page() {
  return (
    <RequirePermission permission="fee.list" module="fees">
      <Suspense fallback={<PageSkeleton />}>
        <InvoicesList />
      </Suspense>
    </RequirePermission>
  );
}
