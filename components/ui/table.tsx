"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Meta } from "@/lib/types";
import { Button } from "./button";

/**
 * On phones each row becomes a stacked card (see .stack-table in globals.css); every cell is labelled
 * with its column header, copied from the header row after each render. Pass stack={false} for wide
 * grids that read better scrolled sideways.
 */
export function Table({ className, stack = true, ...props }: React.TableHTMLAttributes<HTMLTableElement> & { stack?: boolean }) {
  const ref = React.useRef<HTMLTableElement>(null);
  React.useEffect(() => {
    const table = ref.current;
    if (!stack || !table) return;
    const labels: string[] = [];
    table.querySelectorAll("thead tr:last-child th").forEach((th) => {
      const span = (th as HTMLTableCellElement).colSpan || 1;
      for (let i = 0; i < span; i++) labels.push((th.textContent ?? "").trim());
    });
    table.querySelectorAll("tbody tr").forEach((tr) => {
      let col = 0;
      tr.querySelectorAll(":scope > td").forEach((td) => {
        const cell = td as HTMLTableCellElement;
        if (cell.colSpan > 1) cell.removeAttribute("data-label");
        else cell.setAttribute("data-label", labels[col] ?? "");
        col += cell.colSpan || 1;
      });
    });
  });
  return (
    <div className="w-full overflow-x-auto">
      <table ref={ref} className={cn("w-full border-collapse text-left text-sm", stack && "stack-table", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("border-b border-border bg-muted/60 text-xs font-medium text-muted-foreground", className)} {...props} />;
}

export function TableBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("divide-y divide-border", className)} {...props} />;
}

export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("transition-colors hover:bg-muted/40", className)} {...props} />;
}

export function TableHead({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn("px-4 py-3 font-medium whitespace-nowrap", className)} {...props} />;
}

export function TableCell({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

export function PaginationBar({
  meta,
  onPageChange,
}: {
  meta?: Meta | null;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Page <strong className="text-foreground">{meta.page}</strong> of{" "}
        <strong className="text-foreground">{meta.totalPages}</strong> · {meta.total} total
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="xs"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
