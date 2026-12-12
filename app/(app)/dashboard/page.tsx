"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AlertBanner, Button, PageHeader } from "@/components/ui";
import { NoSchoolOnboarding } from "@/components/dashboard/NoSchoolOnboarding";
import { AdminDashboard } from "@/features/dashboard/admin/AdminDashboard";
import { TeacherDashboard } from "@/features/dashboard/teacher/TeacherDashboard";
import { FamilyPortal } from "@/features/portal/FamilyPortal";

export default function DashboardPage() {
  const { schoolId, currentSchool, superAdmin, rolesInSchool, can } = useAuth();
  const router = useRouter();
  // A platform admin with no school of their own starts in the Platform Console.
  const toPlatform = !schoolId && superAdmin;
  useEffect(() => {
    if (toPlatform) router.replace("/platform");
  }, [toPlatform, router]);

  if (!schoolId) {
    return toPlatform ? null : <NoSchoolOnboarding />;
  }

  if (currentSchool?.suspended) {
    return (
      <div className="space-y-6">
        <PageHeader title={currentSchool.name} subtitle="School access restricted" />
        <AlertBanner tone="danger" title="School suspended">
          This school is suspended. Switch to another school from the sidebar or contact the platform administrator.
        </AlertBanner>
        {superAdmin && (
          <Button asChild variant="outline">
            <Link href="/platform">
              <Building2 className="h-4 w-4" />
              Open Platform Console
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const isAdmin = can("report.read") || can("attendance.report") || can("user.list");
  const isTeacher = !isAdmin && (rolesInSchool.includes("TEACHER") || can("attendance.create"));
  const isFamily = !isAdmin && !isTeacher && (rolesInSchool.includes("STUDENT") || rolesInSchool.includes("GUARDIAN"));

  if (isAdmin) return <AdminDashboard />;
  if (isTeacher) return <TeacherDashboard />;
  if (isFamily)
    return (
      <Suspense fallback={null}>
        <FamilyPortal />
      </Suspense>
    );

  return <AdminDashboard />;
}
