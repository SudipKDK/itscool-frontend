"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { PageSkeleton } from "@/components/ui";

export default function HomePage() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status !== "loading") {
      router.replace(status === "authenticated" ? "/dashboard" : "/login");
    }
  }, [status, router]);

  return (
    <div className="mx-auto max-w-6xl p-6 sm:p-8">
      <PageSkeleton />
    </div>
  );
}
