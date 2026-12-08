"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, Undo2 } from "lucide-react";
import { libraryApi } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Book } from "@/lib/types";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, EmptyState, ErrorState, FormField, Input, PageHeader, StatCard, TableSkeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { StudentPicker } from "./StudentPicker";

export function Library() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const manage = can("library.manage");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const [adding, setAdding] = useState(false);
  const [issuing, setIssuing] = useState<Book | null>(null);

  const summary = useQuery({ queryKey: ["library-summary", schoolId], queryFn: () => libraryApi.summary() });
  const books = useQuery({ queryKey: ["library-books", schoolId, term], queryFn: () => libraryApi.books(term || undefined) });
  const loans = useQuery({ queryKey: ["library-loans", schoolId], queryFn: () => libraryApi.loans({ status: "out" }) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["library-summary", schoolId] });
    void qc.invalidateQueries({ queryKey: ["library-books", schoolId] });
    void qc.invalidateQueries({ queryKey: ["library-loans", schoolId] });
  };

  const giveBack = useMutation({
    mutationFn: (id: string) => libraryApi.returnLoan(id),
    onSuccess: (l) => {
      toast.success(`${l.book.title} returned`);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const issue = useMutation({
    mutationFn: (v: { bookId: string; studentId: string }) => libraryApi.issue(v),
    onSuccess: (l) => {
      toast.success(`${l.book.title} lent to ${l.student.name}, due ${formatDate(l.dueOn, "d MMM")}`);
      setIssuing(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const s = summary.data;
  const out = loans.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library"
        subtitle="Books, who has them and what's overdue"
        actions={
          manage && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              Add book
            </Button>
          )
        }
      />

      <section aria-label="Library at a glance" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Titles" loading={summary.isLoading} value={formatNumber(s?.titles ?? 0)} hint={s && `${formatNumber(s.copies)} copies`} />
        <StatCard label="On loan" loading={summary.isLoading} value={formatNumber(s?.onLoan ?? 0)} />
        <StatCard label="Overdue" loading={summary.isLoading} value={formatNumber(s?.overdue ?? 0)} tone={s?.overdue ? "danger" : "default"} hint={s && `Loans are for ${s.loanDays} days`} />
        <StatCard label="Returned" loading={summary.isLoading} value={formatNumber(s?.returned ?? 0)} />
      </section>

      <Tabs defaultValue="catalogue">
        <TabsList>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
          <TabsTrigger value="loans">On loan{s ? ` (${formatNumber(s.onLoan)})` : ""}</TabsTrigger>
        </TabsList>

        <TabsContent value="catalogue" className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, author or ISBN" className="pl-8" aria-label="Search books" />
          </div>
          {books.isLoading ? (
            <TableSkeleton rows={5} />
          ) : books.error ? (
            <ErrorState error={books.error} onRetry={() => void books.refetch()} />
          ) : !books.data?.length ? (
            <EmptyState title={term ? "No books match" : "No books yet"} description={term ? "Try part of the title or the author's surname." : manage ? "Add the first title to start lending." : undefined} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-2xs">
              {books.data.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{b.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {b.author}
                      {b.isbn && <span className="font-mono"> · {b.isbn}</span>}
                    </p>
                  </div>
                  <span className={cn("font-mono text-xs tabular-nums", b.available ? "text-secondary" : "text-danger")}>
                    {b.available} of {b.copies} in
                  </span>
                  {manage && (
                    <Button size="sm" variant="outline" disabled={b.available === 0} onClick={() => setIssuing(b)}>
                      Lend
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="loans">
          {loans.isLoading ? (
            <TableSkeleton rows={4} />
          ) : loans.error ? (
            <ErrorState error={loans.error} onRetry={() => void loans.refetch()} />
          ) : out.length === 0 ? (
            <EmptyState title="No books are out" description="Lent books show here until they come back." />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-2xs">
              {out.map((l) => (
                <li key={l.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{l.book.title}</p>
                    <p className="truncate text-xs text-secondary">
                      {l.student.name}
                      {l.student.className && ` · ${l.student.className}`} · lent {formatDate(l.issuedOn, "d MMM")}
                    </p>
                  </div>
                  <span className={cn("text-xs", l.overdue ? "font-medium text-danger" : "text-secondary")}>
                    {l.overdue ? "Overdue since" : "Due"} {formatDate(l.dueOn, "d MMM yyyy")}
                  </span>
                  {manage && (
                    <Button size="sm" variant="outline" loading={giveBack.isPending && giveBack.variables === l.id} onClick={() => giveBack.mutate(l.id)}>
                      <Undo2 className="h-4 w-4" aria-hidden />
                      Returned
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      {adding && (
        <AddBook
          onClose={() => setAdding(false)}
          onAdded={(b) => {
            toast.success(`${b.title} added`);
            setAdding(false);
            refresh();
          }}
        />
      )}
      <Dialog open={!!issuing} onOpenChange={(o) => !o && !issue.isPending && setIssuing(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Lend {issuing?.title}</DialogTitle>
            <DialogDescription>Due back in {s?.loanDays ?? 14} days.</DialogDescription>
          </DialogHeader>
          <StudentPicker
            exclude={out.filter((l) => l.book.id === issuing?.id).map((l) => l.student.id)}
            onPick={(st) => issuing && issue.mutate({ bookId: issuing.id, studentId: st.id })}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddBook({ onClose, onAdded }: { onClose: () => void; onAdded: (b: Book) => void }) {
  const [b, setB] = useState({ title: "", author: "", isbn: "", copies: "1" });
  const [tried, setTried] = useState(false);
  const errors = {
    title: !b.title.trim() ? "Enter the title" : undefined,
    author: !b.author.trim() ? "Enter the author" : undefined,
    isbn: b.isbn && !/^(97[89])?\d{9}[\dX]$/i.test(b.isbn.replace(/[-\s]/g, "")) ? "ISBN should be 10 or 13 digits" : undefined,
    copies: !/^\d+$/.test(b.copies) || Number(b.copies) < 1 || Number(b.copies) > 500 ? "1 to 500" : undefined,
  };
  const add = useMutation({
    mutationFn: () => libraryApi.createBook({ title: b.title.trim(), author: b.author.trim(), isbn: b.isbn.trim() || null, copies: Number(b.copies) }),
    onSuccess: onAdded,
  });
  const server = add.error instanceof ApiError ? add.error : null;

  return (
    <Dialog open onOpenChange={(o) => !o && !add.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add a book</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!Object.values(errors).some(Boolean)) add.mutate();
          }}
        >
          {server && !Object.keys(server.fields).length && <p className="text-sm text-danger">{server.message}</p>}
          <FormField label="Title" required error={(tried && errors.title) || server?.fields.title}>
            <Input value={b.title} onChange={(e) => setB({ ...b, title: e.target.value })} autoFocus maxLength={200} />
          </FormField>
          <FormField label="Author" required error={(tried && errors.author) || server?.fields.author}>
            <Input value={b.author} onChange={(e) => setB({ ...b, author: e.target.value })} maxLength={120} />
          </FormField>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
            <FormField label="ISBN" error={(tried && errors.isbn) || server?.fields.isbn}>
              <Input value={b.isbn} onChange={(e) => setB({ ...b, isbn: e.target.value })} inputMode="numeric" className="font-mono" />
            </FormField>
            <FormField label="Copies" required error={(tried && errors.copies) || server?.fields.copies}>
              <Input value={b.copies} onChange={(e) => setB({ ...b, copies: e.target.value })} inputMode="numeric" />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={add.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={add.isPending}>
              Add book
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
