import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Statuses are a quiet dot and a word in their colour, not a pill; neutral labels are a hairline tag.
const dot = "before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-current";

const badgeVariants = cva("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium leading-4", {
  variants: {
    variant: {
      neutral: "rounded-sm border border-border px-1.5 py-px text-secondary",
      primary: cn("text-primary", dot),
      success: cn("text-success", dot),
      warning: cn("text-warning", dot),
      danger: cn("text-danger", dot),
      info: cn("text-info", dot),
      outline: "rounded-sm border border-border px-1.5 py-px text-foreground",
    },
  },
  defaultVariants: {
    variant: "neutral",
  },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function statusBadgeVariant(status: string): BadgeProps["variant"] {
  switch (status.toUpperCase()) {
    case "PRESENT": // ink, like the register: only exceptions carry colour
      return "neutral";
    case "ACTIVE":
    case "PAID":
    case "GRADED":
    case "SUBMITTED":
    case "PUBLISHED":
    case "COMPLETED":
    case "PROMOTED":
      return "success";
    case "PARTIAL":
    case "LATE":
    case "HALF_DAY":
    case "DRAFT":
    case "REPEATED":
    case "TODO":
      return "warning";
    case "ABSENT":
    case "OVERDUE":
    case "MISSING":
    case "SUSPENDED":
    case "WITHDRAWN":
    case "FAILED":
      return "danger";
    case "EXCUSED":
    case "TRANSFERRED":
    case "INACTIVE":
    case "UNPAID":
    case "NOT_TAKEN":
      return "info";
    case "VOID":
    case "GRADUATED":
      return "neutral";
    default:
      return "neutral";
  }
}
