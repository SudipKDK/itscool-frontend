import { RequirePermission } from "@/components/layout/RouteGuard";
import { AcademicSetup } from "@/features/setup/AcademicSetup";

export const metadata = { title: "Academic setup" };

export default function Page() {
  return (
    <RequirePermission anyOf={["academicYear.create", "classroom.create", "subject.create", "timetable.create"]}>
      <AcademicSetup />
    </RequirePermission>
  );
}
