import { RequirePermission } from "@/components/layout/RouteGuard";
import { Transport } from "@/features/services/Transport";

export const metadata = { title: "Transport" };

export default function Page() {
  return (
    <RequirePermission permission="transport.read" module="transport">
      <Transport />
    </RequirePermission>
  );
}
