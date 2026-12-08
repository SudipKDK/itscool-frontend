import { RequirePermission } from "@/components/layout/RouteGuard";
import { MarksEntry } from "@/features/exams/MarksEntry";

export const metadata = { title: "Enter marks" };

export default function Page() {
  return (
    <RequirePermission permission="grade.list" module="exams">
      <MarksEntry />
    </RequirePermission>
  );
}
