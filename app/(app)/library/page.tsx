import { RequirePermission } from "@/components/layout/RouteGuard";
import { Library } from "@/features/services/Library";

export const metadata = { title: "Library" };

export default function Page() {
  return (
    <RequirePermission permission="library.read" module="library">
      <Library />
    </RequirePermission>
  );
}
