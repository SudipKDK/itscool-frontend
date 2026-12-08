import { RequirePermission } from "@/components/layout/RouteGuard";
import { Templates } from "@/features/communication/Templates";

export const metadata = { title: "Message templates" };

export default function Page() {
  return (
    <RequirePermission permission="template.read">
      <Templates />
    </RequirePermission>
  );
}
