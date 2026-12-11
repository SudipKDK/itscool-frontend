"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * A create dialog that a link can open, e.g. the dashboard's "Admit a student" → /students?new=1.
 * Closing it drops ?new so a reload doesn't reopen it. Needs a Suspense boundary (useSearchParams).
 */
export function useOpenFromUrl(): [boolean, (open: boolean) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(() => params.get("new") === "1");
  const set = (next: boolean) => {
    setOpen(next);
    if (!next && params.has("new")) {
      const rest = new URLSearchParams(params.toString());
      rest.delete("new");
      router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    }
  };
  return [open, set];
}
