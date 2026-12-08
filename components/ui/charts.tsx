"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function BarSeriesChart({
  data,
  height = 170,
  valueFormatter = (v) => String(v),
  color = "var(--chart-1)",
  emptyText = "No data for this period.",
}: {
  data: { label: string; value: number; subLabel?: string }[];
  height?: number;
  valueFormatter?: (v: number) => string;
  color?: string;
  emptyText?: string;
}) {
  if (!data.length) return <p className="py-8 text-center text-xs text-muted-foreground">{emptyText}</p>;
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2 pt-4" style={{ height }}>
        {data.map((d, i) => {
          const pct = d.value > 0 ? Math.max(4, Math.round((d.value / max) * 100)) : 0; // zero draws nothing, not a stub
          return (
            <div key={i} className="group flex flex-1 flex-col items-center justify-end h-full min-w-0">
              <div className="mb-1 text-2xs font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 tabular-nums truncate max-w-full">
                {valueFormatter(d.value)}
              </div>
              <div
                className="w-full max-w-9 rounded-t-sm transition-opacity duration-150 hover:opacity-80"
                style={{ height: `${pct}%`, backgroundColor: color }}
                title={`${d.label}: ${valueFormatter(d.value)}${d.subLabel ? ` (${d.subLabel})` : ""}`}
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 border-t border-border pt-2">
        {data.map((d, i) => (
          <div key={i} className="flex-1 truncate text-center font-mono text-2xs text-muted-foreground" title={d.label}>
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DualBarChart({
  data,
  height = 170,
  valueFormatter = (v) => String(v),
  primaryLabel = "Primary",
  secondaryLabel = "Secondary",
  emptyText = "No data for this period.",
}: {
  data: { label: string; primary: number; secondary: number }[];
  height?: number;
  valueFormatter?: (v: number) => string;
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyText?: string;
}) {
  if (!data.length) return <p className="py-8 text-center text-xs text-muted-foreground">{emptyText}</p>;
  const max = Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-chart-2" />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-chart-1" />
          {secondaryLabel}
        </span>
      </div>
      <div className="flex items-end gap-2.5" style={{ height }}>
        {data.map((d, i) => (
          <div key={i} className="flex flex-1 items-end justify-center gap-1 h-full min-w-0">
            <div
              className="w-1/2 max-w-4 rounded-t-xs bg-chart-2 transition-opacity duration-150 hover:opacity-80"
              style={{ height: `${Math.max(3, Math.round((d.primary / max) * 100))}%` }}
              title={`${d.label} ${primaryLabel}: ${valueFormatter(d.primary)}`}
            />
            <div
              className="w-1/2 max-w-4 rounded-t-xs bg-chart-1 transition-opacity duration-150 hover:opacity-80"
              style={{ height: `${Math.max(3, Math.round((d.secondary / max) * 100))}%` }}
              title={`${d.label} ${secondaryLabel}: ${valueFormatter(d.secondary)}`}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2.5 border-t border-border pt-2">
        {data.map((d, i) => (
          <div key={i} className="flex-1 truncate text-center font-mono text-2xs text-muted-foreground" title={d.label}>
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBarList({
  items,
  valueFormatter = (v) => `${v}%`,
  emptyText = "No data available.",
}: {
  items: { label: string; value: number; max?: number; hint?: string; tone?: "primary" | "warning" | "danger" }[];
  valueFormatter?: (v: number) => string;
  emptyText?: string;
}) {
  if (!items.length) return <p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>;
  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const pct = Math.min(100, Math.max(0, Math.round((item.value / (item.max ?? 100)) * 100)));
        const barColor =
          item.tone === "danger"
            ? "bg-danger"
            : item.tone === "warning"
            ? "bg-warning"
            : "bg-primary";
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-foreground truncate">{item.label}</span>
              <span className={cn("tabular-nums text-secondary shrink-0")}>
                {valueFormatter(item.value)}
                {item.hint && <span className="text-muted-foreground ml-1">({item.hint})</span>}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className={cn("h-full rounded-full", barColor)} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
