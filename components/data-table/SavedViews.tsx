"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { Bookmark, Check, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormField,
  Input,
} from "@/components/ui";
import type { ColumnVisibilityState } from "./DataTable";

/** A JSON value in localStorage that every component using the same key sees change. */
export function useStoredState<T>(key: string, fallback: T): [T, (next: T) => void] {
  const subscribe = useCallback(
    (cb: () => void) => {
      const on = (e: Event) => {
        const changed = e instanceof StorageEvent ? e.key : (e as CustomEvent<string>).detail;
        if (changed === key || changed === null) cb();
      };
      window.addEventListener("storage", on as EventListener);
      window.addEventListener("itscool-storage", on as EventListener);
      return () => {
        window.removeEventListener("storage", on as EventListener);
        window.removeEventListener("itscool-storage", on as EventListener);
      };
    },
    [key]
  );
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null
  );
  let value = fallback;
  try {
    if (raw) value = JSON.parse(raw) as T;
  } catch {
    // corrupt entry: fall back
  }
  const set = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // private browsing or full storage: the change just won't persist
      }
      window.dispatchEvent(new CustomEvent("itscool-storage", { detail: key }));
    },
    [key]
  );
  return [value, set];
}

export type SavedView = { id: string; name: string; query: string; columns: ColumnVisibilityState };

/** Saved views live in this browser, per school (shortcut: not synced across devices; move to the API when users ask). */
export function SavedViewsMenu({
  storageKey,
  currentQuery,
  currentColumns,
  onApply,
}: {
  storageKey: string;
  currentQuery: string;
  currentColumns: ColumnVisibilityState;
  onApply: (view: SavedView) => void;
}) {
  const [views, setViews] = useStoredState<SavedView[]>(storageKey, []);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const active = views.find((v) => v.query === currentQuery && JSON.stringify(v.columns) === JSON.stringify(currentColumns));
  const trimmed = name.trim();
  const error = !trimmed ? "Give the view a name" : views.some((v) => v.name.toLowerCase() === trimmed.toLowerCase()) ? "A view with this name already exists" : undefined;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <Bookmark className="h-4 w-4" aria-hidden />
            <span className="max-w-32 truncate">{active?.name ?? "Views"}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Saved views</DropdownMenuLabel>
          {views.length === 0 && <p className="px-2.5 pb-2 text-xs text-muted-foreground">Save filters, sort and columns you use often.</p>}
          {views.map((v) => (
            <DropdownMenuItem key={v.id} onSelect={() => onApply(v)} className="group">
              <span className="w-4">{v === active && <Check className="h-3.5 w-3.5 text-primary" aria-label="Current view" />}</span>
              <span className="flex-1 truncate">{v.name}</span>
              <button
                type="button"
                className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 group-focus:opacity-100"
                aria-label={`Delete view ${v.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setViews(views.filter((x) => x.id !== v.id));
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setName("");
              setTouched(false);
              setSaving(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Save current view…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={saving} onOpenChange={setSaving}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Save this view</DialogTitle>
            <DialogDescription>Keeps the current filters, sort and visible columns, in this browser.</DialogDescription>
          </DialogHeader>
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setTouched(true);
              if (error) return;
              setViews([...views, { id: crypto.randomUUID(), name: trimmed, query: currentQuery, columns: currentColumns }]);
              setSaving(false);
            }}
          >
            <FormField label="View name" required error={touched ? error : undefined}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Class 8, active" autoFocus maxLength={40} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSaving(false)}>
                Cancel
              </Button>
              <Button type="submit">Save view</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
