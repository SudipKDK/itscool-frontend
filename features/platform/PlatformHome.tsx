"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Building2, ChevronRight, Plus, Search } from "lucide-react";
import { platformApi } from "@/lib/api";
import { formatDate, formatRelative } from "@/lib/dates";
import { formatMonth, formatNumber, plural } from "@/lib/format";
import { nprWhole } from "@/lib/money";
import type { PlatformSchool } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn, humanize } from "@/lib/utils";
import { Badge, BarSeriesChart, Button, ErrorState, Input, NativeSelect, StatCard } from "@/components/ui";
import { DataTable, columnHelper, type RowSelectionState } from "@/components/data-table/DataTable";
import { Panel } from "@/features/dashboard/admin/panels";

const QUIET_DAYS = 30;
const quiet = (s: PlatformSchool, now: number) => s.status === "ACTIVE" && (!s.lastActivityAt || now - Date.parse(s.lastActivityAt) > QUIET_DAYS * 86_400_000);

/** Schools added per month over the last 12 months, from their creation dates. */
function growth(schools: PlatformSchool[]) {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const key = d.toISOString().slice(0, 7);
    return { label: formatMonth(key), value: schools.filter((s) => s.createdAt.slice(0, 7) === key).length, subLabel: key };
  });
}

export function PlatformOverview() {
  const overview = useQuery({ queryKey: ["platform", "overview"], queryFn: () => platformApi.overview() });
  const schools = useQuery({ queryKey: ["platform", "schools", "", ""], queryFn: () => platformApi.listSchools() });
  const [now] = useState(() => Date.now());
  const o = overview.data;
  const all = schools.data ?? [];
  const attention = [
    ...all.filter((s) => s.status === "SUSPENDED").map((s) => ({ s, why: `Suspended${s.suspendedReason ? `: ${s.suspendedReason}` : ""}`, tone: "danger" as const })),
    ...all.filter((s) => s.status === "ACTIVE" && s.admins.length === 0).map((s) => ({ s, why: "No admin: nobody can manage it", tone: "danger" as const })),
    ...all.filter((s) => quiet(s, now)).map((s) => ({ s, why: s.lastActivityAt ? `No activity for ${formatRelative(s.lastActivityAt).replace(" ago", "")}` : "Never used since it was created", tone: "warning" as const })),
  ];

  if (overview.error) return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Platform</h1>
          <p className="mt-1 text-sm text-secondary">Every school on itscool, at a glance.</p>
        </div>
        <Button asChild>
          <Link href="/platform/schools/new">
            <Plus className="h-4 w-4" aria-hidden />
            Onboard a school
          </Link>
        </Button>
      </header>

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Schools" loading={overview.isLoading} value={o ? formatNumber(o.schools.total) : "—"} hint={o ? `${o.schools.newLast30Days} new in 30 days · ${o.schools.suspended} suspended` : undefined} />
        <StatCard label="Active students" loading={overview.isLoading} value={o ? formatNumber(o.activeStudents) : "—"} hint={o ? `${plural(o.activeTeachers, "active teacher")}` : undefined} />
        <StatCard label="Users" loading={overview.isLoading} value={o ? formatNumber(o.users.total) : "—"} hint={o ? `${formatNumber(o.users.newLast30Days)} new in 30 days · ${Math.round((o.users.verified / Math.max(1, o.users.total)) * 100)}% verified` : undefined} />
        <StatCard
          label="Monthly recurring revenue"
          loading={overview.isLoading}
          value={o ? nprWhole(o.billing.mrr) : "—"}
          hint={o ? `${formatNumber(o.billing.onPlans)} of ${formatNumber(o.schools.active)} active schools on a plan` : undefined}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Panel title="Schools added" description="Per month, last 12 months" className="lg:col-span-3">
          <div className="p-5">
            {schools.isLoading ? <div className="h-44 animate-pulse rounded-md bg-muted" /> : <BarSeriesChart data={growth(all)} valueFormatter={(v) => `${v} ${v === 1 ? "school" : "schools"}`} height={180} />}
            <ul className="sr-only">
              {growth(all).map((g) => (
                <li key={g.subLabel}>
                  {g.label}: {g.value} schools added
                </li>
              ))}
            </ul>
          </div>
        </Panel>
        <Panel title="Needs attention" description={`Suspended, without an admin, or quiet for ${QUIET_DAYS}+ days`} className="lg:col-span-2">
          {schools.isLoading ? (
            <div className="h-44 animate-pulse bg-muted/40" />
          ) : attention.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-secondary">Every school is active and being used.</p>
          ) : (
            <ul className="divide-y divide-border">
              {attention.slice(0, 6).map(({ s, why, tone }) => (
                <li key={`${s.id}-${why}`}>
                  <Link href={`/platform/schools/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-muted/50">
                    <AlertTriangle className={cn("h-4 w-4 shrink-0", tone === "danger" ? "text-danger" : "text-warning")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{s.name}</span>
                      <span className="block truncate text-xs text-secondary">{why}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ─── Schools list ────────────────────────────────────────────────────────────

const h = columnHelper<PlatformSchool>();
const schoolColumns = h.columns([
  h.accessor("name", {
    header: "School",
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => (
      <div className="min-w-0">
        <Link href={`/platform/schools/${row.original.id}`} className="block truncate font-medium text-foreground hover:text-primary">
          {row.original.name}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">{row.original.admins.map((a) => a.email).join(", ") || "No admin"}</span>
      </div>
    ),
  }),
  h.accessor("status", { header: "Status", enableSorting: false, cell: (c) => <Badge variant={c.getValue() === "ACTIVE" ? "success" : "danger"}>{c.getValue() === "ACTIVE" ? "Active" : "Suspended"}</Badge> }),
  h.accessor("students", { header: "Students", enableSorting: false, cell: (c) => formatNumber(c.getValue()) }),
  h.accessor("teachers", { header: "Teachers", enableSorting: false, cell: (c) => formatNumber(c.getValue()) }),
  h.accessor((s) => s.subscription?.plan ?? null, {
    id: "plan",
    header: "Plan",
    enableSorting: false,
    cell: (c) => <span className="text-secondary">{c.getValue() ? humanize(c.getValue()!) : "No plan"}</span>,
  }),
  h.accessor("lastActivityAt", { header: "Last active", enableSorting: false, cell: (c) => <span className="whitespace-nowrap text-secondary">{c.getValue() ? formatRelative(c.getValue()) : "Never"}</span> }),
  h.accessor("createdAt", { header: "Joined", enableSorting: false, cell: (c) => <span className="whitespace-nowrap text-secondary">{formatDate(c.getValue(), "d MMM yyyy")}</span> }),
]);

const LIST_DEFAULTS = { q: "", status: "" };

export function SchoolsList() {
  const [url, setUrl] = useUrlState(LIST_DEFAULTS);
  const [search, setSearch] = useState(url.q);
  const [sel, setSel] = useState<RowSelectionState>({});
  const status = url.status === "ACTIVE" || url.status === "SUSPENDED" ? url.status : undefined;
  const schools = useQuery({ queryKey: ["platform", "schools", url.q, url.status], queryFn: () => platformApi.listSchools({ search: url.q || undefined, status }) });
  const rows = schools.data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Schools</h1>
          <p className="mt-1 text-sm text-secondary">{schools.data ? `${formatNumber(rows.length)} ${url.q || status ? "matching" : "on the platform"}` : "Loading…"}</p>
        </div>
        <Button asChild>
          <Link href="/platform/schools/new">
            <Plus className="h-4 w-4" aria-hidden />
            Onboard a school
          </Link>
        </Button>
      </header>
      <DataTable
        caption="Schools"
        columns={schoolColumns}
        numericColumns={["students", "teachers"]}
        data={rows}
        getRowId={(s) => s.id}
        sorting={[]}
        onSortingChange={() => undefined}
        columnVisibility={{}}
        onColumnVisibilityChange={() => undefined}
        rowSelection={sel}
        onRowSelectionChange={(u) => setSel(typeof u === "function" ? u(sel) : u)}
        loading={schools.isLoading}
        error={schools.error}
        onRetry={() => void schools.refetch()}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        toolbar={
          <>
            <form
              className="relative w-full sm:w-64"
              onSubmit={(e) => {
                e.preventDefault();
                setUrl({ q: search.trim() });
              }}
            >
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => setUrl({ q: search.trim() })} placeholder="Search schools" className="h-8 pl-8" aria-label="Search schools" />
            </form>
            <NativeSelect aria-label="Filter by status" className="h-8 w-36" value={url.status} onChange={(e) => setUrl({ status: e.target.value })} placeholder="Any status" options={[{ value: "ACTIVE", label: "Active" }, { value: "SUSPENDED", label: "Suspended" }]} />
          </>
        }
        empty={
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <Building2 className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium text-foreground">{url.q || status ? "No schools match" : "No schools yet"}</p>
            <p className="mt-1 text-sm text-secondary">Onboard the first school to get started.</p>
          </div>
        }
        mobileCard={(s) => (
          <Link href={`/platform/schools/${s.id}`} className="flex items-start gap-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{s.name}</span>
              <span className="block text-xs text-secondary">
                {formatNumber(s.students)} students · {s.lastActivityAt ? `active ${formatRelative(s.lastActivityAt)}` : "never used"}
              </span>
            </span>
            <Badge variant={s.status === "ACTIVE" ? "success" : "danger"}>{s.status === "ACTIVE" ? "Active" : "Suspended"}</Badge>
          </Link>
        )}
      />
    </div>
  );
}
