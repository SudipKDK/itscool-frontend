import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-lg border border-border bg-surface text-foreground shadow-2xs", className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-start justify-between gap-4 border-b border-border px-5 py-4", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-sm font-medium text-foreground", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-xs text-muted-foreground mt-0.5", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-between gap-3 border-t border-border px-5 py-3.5", className)} {...props} />;
}

/** A figure, its label and what it compares to. Nothing else: no icon tiles or sparklines. */
export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  loading = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  loading?: boolean;
  hint?: React.ReactNode;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  const toneClass = {
    default: "text-foreground",
    primary: "text-primary",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];

  return (
    <Card className={cn("p-4 sm:p-5", className)}>
      <p className="truncate text-sm text-secondary">{label}</p>
      {loading ? (
        <div className="animate-pulse" aria-label={`${label} loading`}>
          <div className="mt-3 h-8 w-24 rounded-md bg-muted" />
          <div className="mt-2 h-3 w-32 rounded-sm bg-muted" />
        </div>
      ) : (
        <>
          <div className={cn("mt-2 text-2xl font-medium leading-tight tabular-nums sm:text-3xl", toneClass)}>{value}</div>
          {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
        </>
      )}
    </Card>
  );
}
