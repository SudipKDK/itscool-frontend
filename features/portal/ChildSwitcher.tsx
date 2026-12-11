"use client";

import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui";
import { useFamily } from "./useFamily";

/** Top-bar switcher for guardians with more than one child: shows the picked child on this page, or the dashboard elsewhere. */
export function ChildSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { isGuardian, isStudent, children, child } = useFamily();
  if (!isGuardian || isStudent || children.length < 2 || !child) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-2.5 text-left text-sm transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label={`Showing ${child.name}. Switch child`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-2xs font-medium text-on-primary" aria-hidden>
            {getInitials(child.name)}
          </span>
          <span className="max-w-24 truncate font-medium text-foreground">{child.firstName}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Your children</DropdownMenuLabel>
        {children.map((c) => (
          <DropdownMenuItem key={c.id} onSelect={() => router.push(`${pathname.startsWith("/my/") ? pathname : "/dashboard"}?child=${c.id}`)} className="gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-2xs font-medium text-primary" aria-hidden>
              {getInitials(c.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{c.name}</span>
              <span className="block truncate text-2xs text-muted-foreground">{c.className ?? "Not enrolled"}</span>
            </span>
            {c.id === child.id && <Check className="h-4 w-4 text-primary" aria-label="Showing now" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
