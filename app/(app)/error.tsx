"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Button, StatusPage } from "@/components/ui";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="500"
      tone="danger"
      icon={<TriangleAlert className="h-6 w-6" />}
      title="This page hit an error"
      description="Something unexpected happened while showing this view. Nothing you saved was lost. Try again, and if it keeps happening, let your administrator know."
      actions={
        <>
          <Button onClick={() => retry()}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
        </>
      }
    />
  );
}
