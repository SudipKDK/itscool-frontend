"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { ModuleId } from "@/lib/types";
import { Button, StatusPage } from "@/components/ui";

export function RequirePermission({
  permission,
  anyOf,
  module,
  superAdminOnly = false,
  children,
}: {
  permission?: string;
  anyOf?: string[];
  /** The page belongs to this module of the school's plan. */
  module?: ModuleId;
  superAdminOnly?: boolean;
  children: React.ReactNode;
}) {
  const { can, hasModule, superAdmin, schoolId, currentSchool } = useAuth();

  if (superAdminOnly) {
    if (!superAdmin) {
      return (
        <AccessDenied
          title="Platform access required"
          description="This area is restricted to platform administrators."
        />
      );
    }
    return <>{children}</>;
  }

  if (!schoolId) {
    return (
      <AccessDenied
        title="No school selected"
        description="Create or join a school from the dashboard to access this module."
      />
    );
  }

  if (currentSchool?.suspended) {
    return (
      <AccessDenied
        title="School suspended"
        description="This school's account is suspended. Switch to another school or contact the platform administrator."
      />
    );
  }

  if (module && !hasModule(module)) {
    return (
      <AccessDenied
        title="Not part of this school's plan"
        description="This module is switched off for your school. A platform administrator can turn it on."
      />
    );
  }

  const allowed =
    (permission ? can(permission) : true) &&
    (anyOf ? anyOf.some((p) => can(p)) : true);

  if (!allowed) {
    return (
      <AccessDenied
        title="You don't have access to this page"
        description="Your role in this school doesn't include this. Ask a school administrator if you need it."
      />
    );
  }

  return <>{children}</>;
}

function AccessDenied({ title, description }: { title: string; description: string }) {
  return (
    <StatusPage
      code="403"
      tone="warning"
      icon={<ShieldAlert className="h-6 w-6" />}
      title={title}
      description={description}
      actions={
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      }
    />
  );
}
