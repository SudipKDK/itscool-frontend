import Link from "next/link";
import { Compass } from "lucide-react";
import { Button, StatusPage } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas">
      <title>Page not found · itscool</title>
      <StatusPage
        code="404"
        icon={<Compass className="h-6 w-6" />}
        title="We couldn't find that page"
        description="The link may be old, or the page was moved. Check the address, or head back to your dashboard."
        actions={
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
      />
    </main>
  );
}
