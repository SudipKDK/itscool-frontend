import { Suspense } from "react";
import { RequirePermission } from "@/components/layout/RouteGuard";
import { Messages } from "@/features/communication/Messages";

export const metadata = { title: "Messages" };

export default function Page() {
  return (
    <RequirePermission permission="message.read">
      {/* Reads ?thread= (links from notifications open the conversation). */}
      <Suspense fallback={null}>
        <Messages />
      </Suspense>
    </RequirePermission>
  );
}
