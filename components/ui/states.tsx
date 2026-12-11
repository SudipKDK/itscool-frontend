"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Info, RefreshCw, AlertTriangle, Lock, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumb,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {breadcrumb && <div className="mb-1 text-xs text-muted-foreground">{breadcrumb}</div>}
        <h1 className="text-xl font-medium text-foreground sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function AlertBanner({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: "border-info/30 bg-info-soft text-info",
    success: "border-success/30 bg-success-soft text-success",
    warning: "border-warning/30 bg-warning-soft text-warning",
    danger: "border-danger/30 bg-danger-soft text-danger",
  }[tone];

  const Icon = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  }[tone];

  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between", styles, className)}>
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0">
          {title && <p className="font-medium">{title}</p>}
          <div className="text-xs sm:text-sm opacity-95">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0 pl-6 sm:pl-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong px-6 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-3 text-muted-foreground [&_svg]:h-5 [&_svg]:w-5" aria-hidden>
          {icon}
        </div>
      )}
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const message = error instanceof Error ? error.message : String(error ?? "Something went wrong.");
  // No access, or not found (e.g. a page opened by URL): retrying can't help, so say so plainly.
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 403 || status === 404) {
    return (
      <StatusPage
        code={String(status)}
        icon={status === 403 ? <Lock className="h-5 w-5" /> : <SearchX className="h-5 w-5" />}
        title={status === 403 ? "You don't have access" : "Not found"}
        description={message}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
        className="py-10"
      />
    );
  }
  return (
    <AlertBanner
      tone="danger"
      title="Could not load data"
      action={
        onRetry ? (
          <Button size="xs" variant="outline" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        ) : undefined
      }
    >
      {message}
    </AlertBanner>
  );
}

/** Full-page outcome: 403, 404, 500, suspended. One design for every "you can't be here" moment. */
export function StatusPage({
  code,
  icon,
  title,
  description,
  actions,
  tone = "neutral",
  className,
}: {
  code?: string;
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  actions?: React.ReactNode;
  tone?: "neutral" | "danger" | "warning";
  className?: string;
}) {
  const tile = { neutral: "bg-muted text-secondary", danger: "bg-danger-soft text-danger", warning: "bg-warning-soft text-warning" }[tone];
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center animate-fade-in", className)}>
      <div className={cn("mb-5 flex h-12 w-12 items-center justify-center rounded-lg", tile)} aria-hidden>
        {icon}
      </div>
      {code && <p className="mb-1 font-mono text-xs font-medium text-muted-foreground">{code}</p>}
      <h1 className="text-2xl font-medium text-foreground">{title}</h1>
      <p className="mt-2 text-sm text-secondary">{description}</p>
      {actions && <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-md bg-muted" />
          <div className="h-4 w-72 rounded-md bg-muted" />
        </div>
        <div className="h-9 w-28 rounded-md bg-muted" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-lg border border-border bg-surface p-5">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="mt-3 h-7 w-20 rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-lg border border-border bg-surface" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 space-y-3 animate-pulse">
      <div className="h-8 rounded-md bg-muted" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-md bg-muted/60" />
      ))}
    </div>
  );
}
