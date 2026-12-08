import { RequirePermission } from "@/components/layout/RouteGuard";
import { InvoiceView } from "@/features/fees/InvoiceView";

export const metadata = { title: "Invoice" };

export default function Page() {
  return (
    <RequirePermission permission="fee.list" module="fees">
      <InvoiceView />
    </RequirePermission>
  );
}
