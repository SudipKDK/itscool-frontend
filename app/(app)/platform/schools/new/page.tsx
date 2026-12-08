import { RequirePermission } from "@/components/layout/RouteGuard";
import { OnboardSchool } from "@/features/platform/OnboardSchool";

export const metadata = { title: "Onboard a school" };

export default function Page() {
  return (
    <RequirePermission superAdminOnly>
      <OnboardSchool />
    </RequirePermission>
  );
}
