import { RequirePermission } from "@/components/layout/RouteGuard";
import { SectionDetail } from "@/features/sections/SectionDetail";

export const metadata = { title: "Section" };

export default function Page() {
  return (
    <RequirePermission permission="classroom.read">
      <SectionDetail />
    </RequirePermission>
  );
}
