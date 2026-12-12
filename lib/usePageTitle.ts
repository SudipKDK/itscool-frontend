"use client";

import { useEffect } from "react";

/** Name the tab after a record once it has loaded (metadata can't: data is fetched in the browser). */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · itscool`;
  }, [title]);
}
