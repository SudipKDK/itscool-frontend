"use client";

import { useEffect, useRef } from "react";
import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
  type OnChangeFn,
  type Row,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, X } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { Meta } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ErrorState,
  NativeSelect,
} from "@/components/ui";

/**
 * The one data table: server-side sort and paging (the API pages at most 100 rows, so any number of
 * records stays fast), column visibility, row selection with a bulk bar, sticky header, cards on phones.
 */
export const dataTableFeatures = tableFeatures({ rowSortingFeature, columnVisibilityFeature, rowSelectionFeature });
export type DTFeatures = typeof dataTableFeatures;
export const columnHelper = <T extends RowData>() => createColumnHelper<DTFeatures, T>();
/** A column list built with columnHelper<T>().columns([...]), which keeps each column's own value type. */
export type DataColumns<T extends RowData> = ReturnType<ReturnType<typeof columnHelper<T>>["columns"]>;
type DisplayColumn<T extends RowData> = ColumnDef<DTFeatures, T>;
export type { ColumnVisibilityState, RowSelectionState, SortingState };

export const PAGE_SIZES = [20, 50, 100] as const;

function IndeterminateCheckbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: (v: boolean) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
      className="h-4 w-4 cursor-pointer rounded border-border-strong accent-primary"
    />
  );
}

/** Checkbox column; put it first. */
export function selectColumn<T extends RowData>(rowLabel: (row: T) => string): DisplayColumn<T> {
  return {
    id: "select",
    enableSorting: false,
    enableHiding: false,
    header: ({ table }) => (
      <IndeterminateCheckbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onChange={(v) => table.toggleAllPageRowsSelected(v)}
        label="Select all rows on this page"
      />
    ),
    cell: ({ row }) => (
      <IndeterminateCheckbox checked={row.getIsSelected()} onChange={(v) => row.toggleSelected(v)} label={`Select ${rowLabel(row.original)}`} />
    ),
  };
}

export function DataTable<T extends RowData>({
  caption,
  columns,
  data,
  getRowId,
  sorting,
  onSortingChange,
  columnVisibility,
  onColumnVisibilityChange,
  rowSelection,
  onRowSelectionChange,
  loading,
  fetching,
  error,
  onRetry,
  empty,
  mobileCard,
  toolbar,
  bulkActions,
  meta,
  onPageChange,
  onPageSizeChange,
  numericColumns = [],
}: {
  /** Column ids holding figures: right-aligned, never wrapped. */
  numericColumns?: string[];
  /** Describes the table for screen readers. */
  caption: string;
  columns: DataColumns<T>;
  data: T[];
  getRowId: (row: T) => string;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  columnVisibility: ColumnVisibilityState;
  onColumnVisibilityChange: OnChangeFn<ColumnVisibilityState>;
  rowSelection: RowSelectionState;
  onRowSelectionChange: OnChangeFn<RowSelectionState>;
  /** First load: skeleton rows. */
  loading: boolean;
  /** Refetch with the previous page still shown: dims the rows. */
  fetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty: React.ReactNode;
  mobileCard: (row: T, select: { selected: boolean; toggle: (v: boolean) => void }) => React.ReactNode;
  toolbar?: React.ReactNode;
  bulkActions?: (selected: T[]) => React.ReactNode;
  meta?: Meta;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId: (row: T) => getRowId(row),
    state: { sorting, columnVisibility, rowSelection },
    onSortingChange,
    onColumnVisibilityChange,
    onRowSelectionChange,
    manualSorting: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;
  const selected = table.getSelectedRowModel().rows.map((r: Row<DTFeatures, T>) => r.original);
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && typeof c.columnDef.header === "string");
  const visibleCount = table.getVisibleLeafColumns().length;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-2xs">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        {toolbar}
        <div className="ml-auto flex items-center gap-2">
          {hideable.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="hidden md:inline-flex">
                  <Columns3 className="h-4 w-4" aria-hidden />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {hideable.map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {c.columnDef.header as string}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {selected.length > 0 && bulkActions && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft px-3 py-2 animate-fade-in" role="region" aria-label="Bulk actions">
          <span className="text-sm font-medium text-primary tabular-nums">{formatNumber(selected.length)} selected</span>
          <Button variant="ghost" size="xs" onClick={() => table.resetRowSelection()}>
            <X className="h-3.5 w-3.5" aria-hidden />
            Clear
          </Button>
          <div className="ml-auto flex flex-wrap items-center gap-2">{bulkActions(selected)}</div>
        </div>
      )}

      {error ? (
        <div className="p-4">
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      ) : !loading && rows.length === 0 ? (
        empty
      ) : (
        <>
          {/* Desktop and tablet: a real table, scrolling inside its frame so the header can stick. */}
          <div className={cn("hidden max-h-[70vh] overflow-auto md:block", fetching && "opacity-60 transition-opacity duration-150")} aria-busy={loading || fetching}>
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{caption}</caption>
              <thead className="sticky top-0 z-10 bg-muted text-xs font-medium text-muted-foreground shadow-[inset_0_-1px_0_var(--border)]">
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const col = header.column;
                      const sorted = col.getIsSorted();
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : col.getCanSort() ? "none" : undefined}
                          className={cn("h-10 whitespace-nowrap px-4 font-medium", header.id === "select" && "w-10 px-3", numericColumns.includes(header.id) && "text-right")}
                        >
                          {header.isPlaceholder ? null : col.getCanSort() ? (
                            <button
                              type="button"
                              onClick={col.getToggleSortingHandler()}
                              className="-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors duration-150 hover:bg-subtle hover:text-foreground"
                            >
                              <table.FlexRender header={header} />
                              {sorted === "asc" ? (
                                <ArrowUp className="h-3.5 w-3.5 text-foreground" aria-hidden />
                              ) : sorted === "desc" ? (
                                <ArrowDown className="h-3.5 w-3.5 text-foreground" aria-hidden />
                              ) : (
                                <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
                              )}
                            </button>
                          ) : (
                            <table.FlexRender header={header} />
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border">
                {loading
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <tr key={i}>
                        <td colSpan={visibleCount} className="px-4 py-2.5">
                          <div className="h-6 animate-pulse rounded-md bg-muted" />
                        </td>
                      </tr>
                    ))
                  : rows.map((row) => (
                      <tr key={row.id} data-selected={row.getIsSelected() || undefined} className="transition-colors duration-100 hover:bg-muted/50 data-[selected]:bg-primary-soft">
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className={cn("h-12 px-4 align-middle", cell.column.id === "select" && "w-10 px-3", numericColumns.includes(cell.column.id) && "whitespace-nowrap text-right tabular-nums")}>
                            <table.FlexRender cell={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {/* Phones: stacked cards with the same selection. */}
          <ul className={cn("divide-y divide-border md:hidden", fetching && "opacity-60")} aria-label={caption} aria-busy={loading || fetching}>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="p-4">
                    <div className="h-12 animate-pulse rounded-md bg-muted" />
                  </li>
                ))
              : rows.map((row) => (
                  <li key={row.id} className={cn("p-4", row.getIsSelected() && "bg-primary-soft")}>
                    {mobileCard(row.original, { selected: row.getIsSelected(), toggle: (v) => row.toggleSelected(v) })}
                  </li>
                ))}
          </ul>
        </>
      )}

      {meta && meta.total > 0 && <Pagination meta={meta} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />}
    </div>
  );
}

function Pagination({ meta, onPageChange, onPageSizeChange }: { meta: Meta; onPageChange: (p: number) => void; onPageSizeChange: (s: number) => void }) {
  const from = (meta.page - 1) * meta.pageSize + 1;
  const to = Math.min(meta.page * meta.pageSize, meta.total);
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
      <p className="tabular-nums" aria-live="polite">
        <span className="font-medium text-foreground">
          {formatNumber(from)}–{formatNumber(to)}
        </span>{" "}
        of {formatNumber(meta.total)}
      </p>
      <div className="flex items-center gap-3">
        <label className="hidden items-center gap-2 sm:flex">
          Rows per page
          <NativeSelect value={String(meta.pageSize)} onChange={(e) => onPageSizeChange(Number(e.target.value))} className="h-8 w-20" options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))} />
        </label>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="px-2 tabular-nums">
            Page {formatNumber(meta.page)} of {formatNumber(Math.max(1, meta.totalPages))}
          </span>
          <Button variant="outline" size="icon-sm" disabled={meta.page >= meta.totalPages} onClick={() => onPageChange(meta.page + 1)} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </nav>
  );
}

/** Checkbox for a mobile card, matching the table's. */
export function CardCheckbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <IndeterminateCheckbox checked={checked} onChange={onChange} label={label} />;
}
