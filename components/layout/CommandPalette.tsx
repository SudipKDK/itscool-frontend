"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { Building2, GraduationCap, LogOut, Moon, Plus, Receipt, Search, Sun } from "lucide-react";
import { financeApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { NavGroup } from "./nav";

const itemClass =
  "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-secondary data-[selected=true]:bg-muted data-[selected=true]:text-foreground";
const groupClass =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground";

/** Opens on ⌘K / Ctrl+K anywhere, or from the top bar's search button. */
export function useCommandPaletteHotkey(setOpen: (fn: (open: boolean) => boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}

export function CommandPalette({
  open,
  onOpenChange,
  nav,
  onCreateSchool,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nav: NavGroup[];
  onCreateSchool: () => void;
}) {
  const router = useRouter();
  const { schools, schoolId, selectSchool, can, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");

  // Debounce the server search; navigation items filter instantly on the client.
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 200);
    return () => clearTimeout(t);
  }, [search]);

  const canSearchStudents = !!schoolId && can("student.list");
  const students = useQuery({
    queryKey: ["palette-students", schoolId, term],
    queryFn: () => studentsApi.list({ search: term, pageSize: 6 }),
    enabled: open && canSearchStudents && term.length >= 2,
  });
  // Invoice numbers have digits; names are already covered by the student results.
  const canSearchInvoices = !!schoolId && can("fee.list") && /\d/.test(term);
  const invoices = useQuery({
    queryKey: ["palette-invoices", schoolId, term],
    queryFn: () => financeApi.listInvoices({ search: term, pageSize: 5 }),
    enabled: open && canSearchInvoices && term.length >= 2,
  });

  const run = (fn: () => void) => {
    onOpenChange(false);
    setSearch("");
    fn();
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setSearch("");
      }}
      label="Command palette"
      loop
      overlayClassName="fixed inset-0 z-50 bg-overlay animate-fade-in"
      contentClassName="fixed left-1/2 top-20 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-lg animate-pop-in"
    >
      <div className="flex items-center gap-2 border-b border-border px-3">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <Command.Input
          value={search}
          onValueChange={setSearch}
          placeholder={canSearchStudents ? "Search pages, students, guardian phones, invoices…" : "Search pages and actions…"}
          className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-2xs text-muted-foreground sm:inline">Esc</kbd>
      </div>
      <Command.List className="max-h-96 overflow-y-auto p-2">
        <Command.Empty className="px-3 py-8 text-center text-sm text-muted-foreground">
          {students.isFetching || invoices.isFetching
            ? "Searching…"
            : canSearchStudents
              ? "No results. Try a page name, a student's name or admission number, a guardian's phone, or an invoice number."
              : "No results. Try a page name, like Homework or Results."}
        </Command.Empty>

        {canSearchStudents && term.length >= 2 && (students.data?.data.length ?? 0) > 0 && (
          <Command.Group heading="Students" className={groupClass}>
            {students.data!.data.map((s) => (
              <Command.Item
                key={s.id}
                value={`student ${s.firstName} ${s.lastName} ${s.admissionNumber ?? ""} ${s.id}`}
                onSelect={() => run(() => router.push(`/students/${s.id}`))}
                className={itemClass}
              >
                <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">
                  {s.firstName} {s.lastName}
                </span>
                {s.admissionNumber && <span className="ml-auto font-mono text-2xs text-muted-foreground">{s.admissionNumber}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {canSearchInvoices && term.length >= 2 && (invoices.data?.data.length ?? 0) > 0 && (
          <Command.Group heading="Invoices" className={groupClass}>
            {invoices.data!.data.map((inv) => (
              <Command.Item
                key={inv.id}
                value={`invoice ${inv.number} ${inv.student.name} ${inv.id}`}
                onSelect={() => run(() => router.push(`/finance/invoices/${inv.id}`))}
                className={itemClass}
              >
                <Receipt className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">
                  {inv.student.name} · {inv.title}
                </span>
                <span className="ml-auto font-mono text-2xs text-muted-foreground">{inv.number}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {nav.map((g) => (
          <Command.Group key={g.title} heading={g.title} className={groupClass}>
            {g.items.map((item) => (
              <Command.Item
                key={item.href}
                value={`${item.label} ${item.keywords ?? ""}`}
                onSelect={() => run(() => router.push(item.href))}
                className={itemClass}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </Command.Item>
            ))}
          </Command.Group>
        ))}

        {schools.length > 1 && (
          <Command.Group heading="Switch school" className={groupClass}>
            {schools
              .filter((s) => s.id !== schoolId)
              .map((s) => (
                <Command.Item key={s.id} value={`switch school ${s.name}`} onSelect={() => run(() => selectSchool(s.id))} className={itemClass}>
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden />
                  {s.name}
                </Command.Item>
              ))}
          </Command.Group>
        )}

        <Command.Group heading="Actions" className={groupClass}>
          <Command.Item
            value="toggle theme dark light mode"
            onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
            className={itemClass}
          >
            {resolvedTheme === "dark" ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
            Switch to {resolvedTheme === "dark" ? "light" : "dark"} theme
          </Command.Item>
          <Command.Item value="create new school" onSelect={() => run(onCreateSchool)} className={itemClass}>
            <Plus className="h-4 w-4" aria-hidden />
            Create a school
          </Command.Item>
          <Command.Item value="sign out log out" onSelect={() => run(() => void logout())} className={itemClass}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
