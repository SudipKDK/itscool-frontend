import { Suspense } from "react";
import { notFound } from "next/navigation";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { PageSkeleton } from "@/components/ui";
import { MySection } from "@/features/portal/MySection";
import { isPortalSection, PORTAL_SECTIONS } from "@/features/portal/sections";

export async function generateMetadata({ params }: PageProps<"/my/[section]">) {
  const { section } = await params;
  return { title: isPortalSection(section) ? PORTAL_SECTIONS[section].title : "Not found" };
}

export default async function Page({ params }: PageProps<"/my/[section]">) {
  const { section } = await params;
  if (!isPortalSection(section)) notFound();
  const { title, permission } = PORTAL_SECTIONS[section];
  return (
    <RequirePermission permission={permission}>
      {/* useFamily reads ?child= */}
      <Suspense fallback={<PageSkeleton />}>
        <MySection section={section} title={title} />
      </Suspense>
    </RequirePermission>
  );
}
