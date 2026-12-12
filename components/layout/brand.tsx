"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui";

export function Wordmark({ href = "/dashboard" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-md text-foreground">
      {/* The mark is a ticked register cell, flat in the school's accent. */}
      <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-primary" aria-hidden>
        <rect x="1" y="1" width="18" height="18" rx="4" fill="currentColor" />
        <path d="M5.75 10.25 8.6 13.1 14.25 7.25" fill="none" stroke="var(--on-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-base font-semibold">itscool</span>
    </Link>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon-sm" className="max-sm:size-10" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} aria-label="Toggle dark mode">
      <Sun className="h-4 w-4 dark:hidden" />
      <Moon className="hidden h-4 w-4 dark:block" />
    </Button>
  );
}
