"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, GraduationCap, MoreHorizontal, Phone, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { academicApi, admissionsApi, type AdmissionPage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative, toInputDate } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { GENDERS, type Admission, type AdmissionStage } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn, humanize } from "@/lib/utils";
import {
  Badge,
  Button,
  ConfirmDialog,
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
  DropdownMenuTrigger,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  SheetContent,
  Textarea,
} from "@/components/ui";

const COLUMNS: { stage: AdmissionStage; title: string; hint: string }[] = [
  { stage: "ENQUIRY", title: "Enquiries", hint: "Asked about a place" },
  { stage: "APPLIED", title: "Applied", hint: "Form and documents in" },
  { stage: "OFFERED", title: "Offered", hint: "Place offered, awaiting yes" },
  { stage: "ENROLLED", title: "Enrolled", hint: "Now a student" },
  { stage: "DECLINED", title: "Declined", hint: "Withdrawn or not offered" },
];
const MOVABLE: AdmissionStage[] = ["ENQUIRY", "APPLIED", "OFFERED", "DECLINED"];
const name = (a: Admission) => `${a.firstName} ${a.lastName}`;
const PAGE_SIZE = 100;
type Pages = InfiniteData<AdmissionPage, number>;

/** Move a card between columns in cached pages, keeping the per-stage counts in step. */
const withStage = (d: Pages | undefined, a: Admission, stage: AdmissionStage): Pages | undefined =>
  d && {
    ...d,
    pages: d.pages.map((p) => ({
      data: p.data.map((r) => (r.id === a.id ? { ...r, stage } : r)),
      meta: p.meta && { ...p.meta, stageCounts: { ...p.meta.stageCounts, [a.stage]: p.meta.stageCounts[a.stage] - 1, [stage]: p.meta.stageCounts[stage] + 1 } },
    })),
  };

export function AdmissionsBoard() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [url, setUrl] = useUrlState({ open: "", q: "" });
  const [creating, setCreating] = useState(false);
  const [declining, setDeclining] = useState<Admission | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<AdmissionStage | null>(null);
  const [search, setSearch] = useState(url.q);
  const canEdit = can("student.create");

  useEffect(() => {
    if (search.trim() === url.q) return;
    const t = setTimeout(() => setUrl({ q: search.trim() }), 300);
    return () => clearTimeout(t);
  }, [search, url.q, setUrl]);

  const years = useQuery({ queryKey: ["academic-years", schoolId], queryFn: () => academicApi.listYears() });
  const year = years.data?.find((y) => y.isCurrent);
  const key = ["admissions", schoolId, url.q];
  const list = useInfiniteQuery({
    queryKey: key,
    enabled: !!year,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => admissionsApi.list({ search: url.q || undefined, page: pageParam, pageSize: PAGE_SIZE }),
    getNextPageParam: (last) => (last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
  const all = list.data?.pages.flatMap((p) => p.data) ?? [];
  const meta = list.data?.pages.at(-1)?.meta;
  const countOf = (s: AdmissionStage) => meta?.stageCounts[s] ?? all.filter((a) => a.stage === s).length;
  const open = all.find((a) => a.id === url.open) ?? null;

  // Optimistic: the card moves at once; if the server says no, it moves back.
  const move = useMutation({
    mutationFn: ({ a, stage, declineReason }: { a: Admission; stage: Exclude<AdmissionStage, "ENROLLED">; declineReason?: string }) => admissionsApi.update(a.id, { stage, declineReason }),
    onMutate: async ({ a, stage }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Pages>(key);
      qc.setQueryData<Pages>(key, (d) => withStage(d, a, stage));
      return { prev };
    },
    onError: (err: Error, _v, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      toast.error(err.message);
    },
    onSuccess: (_d, { a, stage }) => toast.success(`${name(a)} moved to ${COLUMNS.find((c) => c.stage === stage)!.title.toLowerCase()}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["admissions", schoolId] }),
  });
  const moveTo = (a: Admission, stage: AdmissionStage) => {
    if (stage === a.stage || stage === "ENROLLED") return stage === "ENROLLED" && a.stage !== "ENROLLED" ? setUrl({ open: a.id }) : undefined;
    if (stage === "DECLINED") return setDeclining(a);
    move.mutate({ a, stage: stage as Exclude<AdmissionStage, "ENROLLED"> });
  };

  const total = meta?.total ?? all.length;
  const active = total - countOf("DECLINED");
  const enrolled = countOf("ENROLLED");

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Admissions</h1>
          <p className="mt-1 text-sm text-secondary">
            {year ? `${year.name} intake` : "Current year"}
            {list.data && ` · ${formatNumber(active)} in the pipeline · ${formatNumber(enrolled)} enrolled`}
            {list.data && active > 0 && ` (${Math.round((enrolled / active) * 100)}%)`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Child, parent or phone" className="pl-8" aria-label="Search admissions" />
          </div>
          {canEdit && (
            <Button onClick={() => setCreating(true)} disabled={!year}>
              <Plus className="h-4 w-4" aria-hidden />
              New enquiry
            </Button>
          )}
        </div>
      </header>

      {!years.isLoading && !year ? (
        <Empty title="No current academic year" body="Admissions are for a school year. Create one in Academic setup first." action={<Button asChild variant="outline"><Link href="/setup">Academic setup</Link></Button>} />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        // Columns scroll sideways on small screens; every move also has a menu, so touch and keyboard work.
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          <div className="grid min-w-256 grid-cols-5 gap-3 xl:min-w-0">
            {COLUMNS.map((col) => {
              const cards = all.filter((a) => a.stage === col.stage);
              const droppable = canEdit && col.stage !== "ENROLLED";
              return (
                <section
                  key={col.stage}
                  aria-label={`${col.title}, ${countOf(col.stage)}`}
                  onDragOver={(e) => {
                    if (!droppable || !dragging) return;
                    e.preventDefault();
                    setOver(col.stage);
                  }}
                  onDragLeave={() => setOver((o) => (o === col.stage ? null : o))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const a = all.find((x) => x.id === dragging);
                    setOver(null);
                    setDragging(null);
                    if (a && a.stage !== "ENROLLED") moveTo(a, col.stage);
                  }}
                  className={cn("flex min-h-64 flex-col rounded-md border border-border bg-muted/50 transition-colors duration-150", over === col.stage && "border-primary bg-primary-soft")}
                >
                  <header className="flex items-baseline justify-between gap-2 px-3 pb-2 pt-3">
                    <h2 className="text-sm font-medium text-foreground">{col.title}</h2>
                    <span className="text-xs tabular-nums text-muted-foreground">{list.isLoading ? "" : formatNumber(countOf(col.stage))}</span>
                  </header>
                  <p className="px-3 pb-2 text-2xs text-muted-foreground">{col.hint}</p>
                  <ul className="flex-1 space-y-2 px-2 pb-2">
                    {list.isLoading
                      ? [0, 1].map((i) => <li key={i} className="h-20 animate-pulse rounded-md bg-surface" />)
                      : cards.map((a) => (
                          <li
                            key={a.id}
                            draggable={canEdit && a.stage !== "ENROLLED"}
                            onDragStart={(e) => {
                              setDragging(a.id);
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => {
                              setDragging(null);
                              setOver(null);
                            }}
                            className={cn("group rounded-md border border-border bg-surface p-3 shadow-2xs transition-shadow duration-150 hover:shadow-sm", dragging === a.id && "opacity-50", canEdit && a.stage !== "ENROLLED" && "cursor-grab active:cursor-grabbing")}
                          >
                            <div className="flex items-start gap-2">
                              <button type="button" onClick={() => setUrl({ open: a.id })} className="min-w-0 flex-1 text-left">
                                <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">{name(a)}</span>
                                <span className="block truncate text-xs text-secondary">
                                  {a.grade.name} · {a.guardianFirstName} {a.guardianLastName}
                                </span>
                                <span className="mt-1 block text-2xs text-muted-foreground">
                                  {a.source && `${a.source} · `}
                                  {formatRelative(a.updatedAt)}
                                </span>
                              </button>
                              {canEdit && a.stage !== "ENROLLED" && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon-sm" aria-label={`Move ${name(a)}`} className="-mr-1 -mt-1 shrink-0">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Move to</DropdownMenuLabel>
                                    {COLUMNS.filter((c) => c.stage !== a.stage).map((c) => (
                                      <DropdownMenuItem key={c.stage} onSelect={() => moveTo(a, c.stage)}>
                                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                                        {c.stage === "ENROLLED" ? "Enrol…" : c.title}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                            {a.stage === "DECLINED" && a.declineReason && <p className="mt-1.5 text-2xs text-secondary">{a.declineReason}</p>}
                          </li>
                        ))}
                    {!list.isLoading && cards.length === 0 && <li className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">{droppable ? "Drop here" : "None yet"}</li>}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {list.hasNextPage && (
        <div className="flex items-center justify-center gap-3 text-sm text-secondary">
          <span>
            Showing {formatNumber(all.length)} of {formatNumber(total)}, most recently updated first
          </span>
          <Button variant="outline" size="sm" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}

      {!list.isLoading && all.length === 0 && year && !url.q && (
        <p className="text-center text-sm text-secondary">Record each family that asks about a place; move them across as they apply, get an offer and join.</p>
      )}

      {creating && year && <EnquiryDialog academicYearId={year.id} onClose={() => setCreating(false)} />}
      <Dialog open={!!open} onOpenChange={(o) => !o && setUrl({ open: "" })}>
        {open && (
          <SheetContent side="right" title={name(open)} className="overflow-y-auto">
            <ApplicantPanel a={open} canEdit={canEdit} onMove={(s) => moveTo(open, s)} onClose={() => setUrl({ open: "" })} />
          </SheetContent>
        )}
      </Dialog>
      <DeclineDialog
        a={declining}
        onClose={() => setDeclining(null)}
        onDecline={(reason) => {
          if (declining) move.mutate({ a: declining, stage: "DECLINED", declineReason: reason });
          setDeclining(null);
        }}
      />
    </div>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
      <UserPlus className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-secondary">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function DeclineDialog({ a, onClose, onDecline }: { a: Admission | null; onClose: () => void; onDecline: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Dialog open={!!a} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Decline {a ? name(a) : ""}?</DialogTitle>
          <DialogDescription>You can reopen it later by moving the card back.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onDecline(reason.trim());
            setReason("");
          }}
          className="space-y-4"
        >
          <FormField label="Reason" hint="Optional, for your records">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. No seats in Class 5, family moved" maxLength={300} autoFocus />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Decline
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Applicant drawer ────────────────────────────────────────────────────────

function ApplicantPanel({ a, canEdit, onMove, onClose }: { a: Admission; canEdit: boolean; onMove: (s: AdmissionStage) => void; onClose: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [notes, setNotes] = useState(a.notes ?? "");
  const sections = useQuery({ queryKey: ["sections", schoolId, a.academicYearId], queryFn: () => academicApi.listSections({ academicYearId: a.academicYearId }) });
  const options = (sections.data ?? []).filter((s) => s.grade.id === a.gradeId);
  const [sectionId, setSectionId] = useState("");
  const [roll, setRoll] = useState("");
  const [admNo, setAdmNo] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admissions", schoolId] });

  const saveNotes = useMutation({
    mutationFn: () => admissionsApi.update(a.id, { notes: notes.trim() || null }),
    onSuccess: () => {
      toast.success("Notes saved");
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const enrol = useMutation({
    mutationFn: () => admissionsApi.enrol(a.id, { sectionId: sectionId || options[0]!.id, rollNumber: roll.trim() || null, admissionNumber: admNo.trim() || null }),
    onSuccess: (r) => {
      toast.success(`${name(a)} is now a student`, { action: { label: "Open record", onClick: () => router.push(`/students/${r.student!.id}`) } });
      void refresh();
      void qc.invalidateQueries({ queryKey: ["students", schoolId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: () => admissionsApi.remove(a.id),
    onSuccess: () => {
      toast.success("Enquiry deleted");
      onClose();
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stage = COLUMNS.find((c) => c.stage === a.stage)!;
  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border px-5 py-4">
        <Badge variant={a.stage === "ENROLLED" ? "success" : a.stage === "DECLINED" ? "danger" : "neutral"}>{stage.title}</Badge>
        <h2 className="mt-2 text-lg font-medium text-foreground">{name(a)}</h2>
        <p className="text-sm text-secondary">
          Applying for {a.grade.name}
          {a.dateOfBirth && ` · born ${formatDate(a.dateOfBirth, "d MMM yyyy")}`}
          {a.gender && ` · ${humanize(a.gender)}`}
        </p>
      </header>
      <div className="flex-1 space-y-6 px-5 py-5">
        <section className="space-y-2">
          <h3 className="text-xs font-medium text-muted-foreground">Family</h3>
          <p className="text-sm text-foreground">
            {a.guardianFirstName} {a.guardianLastName} <span className="text-secondary">({a.guardianRelationship.toLowerCase()})</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {a.guardianPhone && (
              <Button asChild size="sm" variant="outline">
                <a href={`tel:${a.guardianPhone}`}>
                  <Phone className="h-4 w-4" aria-hidden />
                  <span className="tabular-nums">{a.guardianPhone}</span>
                </a>
              </Button>
            )}
            {a.guardianEmail && (
              <Button asChild size="sm" variant="outline">
                <a href={`mailto:${a.guardianEmail}`}>{a.guardianEmail}</a>
              </Button>
            )}
          </div>
          {a.source && <p className="text-xs text-muted-foreground">Heard about us: {a.source}</p>}
        </section>

        {a.stage === "ENROLLED" ? (
          <section className="rounded-lg border border-success/30 bg-success-soft p-4">
            <p className="text-sm font-medium text-success">Enrolled</p>
            {a.student && (
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link href={`/students/${a.student.id}`}>
                  <GraduationCap className="h-4 w-4" aria-hidden />
                  Open student record
                </Link>
              </Button>
            )}
          </section>
        ) : (
          canEdit && (
            <>
              <section className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">Stage</h3>
                <div className="flex flex-wrap gap-1.5">
                  {MOVABLE.filter((s) => s !== a.stage).map((s) => (
                    <Button key={s} size="sm" variant="outline" onClick={() => onMove(s)}>
                      {COLUMNS.find((c) => c.stage === s)!.title}
                    </Button>
                  ))}
                </div>
                {a.stage === "DECLINED" && a.declineReason && <p className="text-xs text-secondary">Declined: {a.declineReason}</p>}
              </section>

              {a.stage !== "DECLINED" && (
                <section className="space-y-3 rounded-lg border border-border p-4">
                  <h3 className="text-sm font-medium text-foreground">Enrol as a student</h3>
                  {sections.isLoading ? (
                    <div className="h-9 animate-pulse rounded-md bg-muted" />
                  ) : options.length === 0 ? (
                    <p className="text-sm text-secondary">
                      {a.grade.name} has no sections this year. <Link href="/sections" className="text-primary hover:underline">Add one</Link> first.
                    </p>
                  ) : (
                    <form
                      className="space-y-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        enrol.mutate();
                      }}
                    >
                      <FormField label="Section" required>
                        <NativeSelect value={sectionId || options[0]!.id} onChange={(e) => setSectionId(e.target.value)} options={options.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name} (${s._count.enrollments} students)` }))} />
                      </FormField>
                      <div className="grid grid-cols-2 gap-3">
                        <FormField label="Roll number">
                          <Input value={roll} onChange={(e) => setRoll(e.target.value)} maxLength={20} />
                        </FormField>
                        <FormField label="Admission number">
                          <Input value={admNo} onChange={(e) => setAdmNo(e.target.value)} maxLength={50} className="font-mono" />
                        </FormField>
                      </div>
                      <p className="text-xs text-secondary">Creates the student, their enrollment and {a.guardianFirstName} as primary guardian, together.</p>
                      <Button type="submit" loading={enrol.isPending} className="w-full">
                        <GraduationCap className="h-4 w-4" aria-hidden />
                        Enrol {a.firstName}
                      </Button>
                    </form>
                  )}
                </section>
              )}
            </>
          )
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-medium text-muted-foreground">Notes</h3>
          {canEdit && a.stage !== "ENROLLED" ? (
            <>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Visits, documents still needed, follow-up calls…" maxLength={2000} aria-label="Notes" />
              <Button size="sm" variant="outline" disabled={notes === (a.notes ?? "")} loading={saveNotes.isPending} onClick={() => saveNotes.mutate()}>
                Save notes
              </Button>
            </>
          ) : (
            <p className="whitespace-pre-wrap text-sm text-secondary">{a.notes || "None"}</p>
          )}
        </section>
        <p className="text-xs text-muted-foreground">
          Added {formatDate(a.createdAt, "d MMM yyyy")} · updated {formatRelative(a.updatedAt)}
        </p>
      </div>
      {canEdit && a.stage !== "ENROLLED" && (
        <footer className="border-t border-border px-5 py-3">
          <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft" onClick={() => setDeleting(true)}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete enquiry
          </Button>
        </footer>
      )}
      <ConfirmDialog open={deleting} onOpenChange={setDeleting} title={`Delete ${name(a)}?`} description="The enquiry and its notes are removed for good." confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate()} />
    </div>
  );
}

// ─── New enquiry ─────────────────────────────────────────────────────────────

const enquirySchema = z
  .object({
    firstName: z.string().trim().min(1, "Child's first name is required").max(100),
    lastName: z.string().trim().min(1, "Child's last name is required").max(100),
    gradeId: z.string().min(1, "Which class are they applying for?"),
    dateOfBirth: z.string().refine((d) => !d || d < new Date().toISOString().slice(0, 10), "Must be in the past"),
    gender: z.enum(["", ...GENDERS]),
    guardianFirstName: z.string().trim().min(1, "Parent's first name is required").max(100),
    guardianLastName: z.string().trim().min(1, "Parent's last name is required").max(100),
    guardianRelationship: z.string().trim().min(1).max(50),
    guardianPhone: z.string().trim().refine((v) => !v || /^\+?[\d\s-]{7,20}$/.test(v), "Enter a phone number like +977 98XXXXXXXX"),
    guardianEmail: z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email"),
    source: z.string(),
    notes: z.string().trim().max(2000),
  })
  .refine((v) => v.guardianPhone || v.guardianEmail, { path: ["guardianPhone"], message: "Add a phone number or email so you can reach them" });
type EnquiryValues = z.infer<typeof enquirySchema>;

function EnquiryDialog({ academicYearId, onClose }: { academicYearId: string; onClose: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const grades = useQuery({ queryKey: ["grades", schoolId], queryFn: () => academicApi.listGrades() });
  const form = useForm<EnquiryValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { firstName: "", lastName: "", gradeId: "", dateOfBirth: "", gender: "", guardianFirstName: "", guardianLastName: "", guardianRelationship: "Mother", guardianPhone: "", guardianEmail: "", source: "Walk-in", notes: "" },
  });
  const e = form.formState.errors;
  const create = useMutation({
    mutationFn: (v: EnquiryValues) =>
      admissionsApi.create({
        ...v,
        academicYearId,
        dateOfBirth: v.dateOfBirth || null,
        gender: v.gender || null,
        guardianPhone: v.guardianPhone || null,
        guardianEmail: v.guardianEmail || null,
        source: v.source || null,
        notes: v.notes || null,
      }),
    onSuccess: (a) => {
      toast.success(`${name(a)} added to enquiries`);
      void qc.invalidateQueries({ queryKey: ["admissions", schoolId] });
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !create.isPending && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>New enquiry</DialogTitle>
          <DialogDescription>Just the basics. Details can be added as they apply.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => create.mutate(v))} className="space-y-5" noValidate>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium text-foreground">Child</legend>
            <FormField label="First name" required error={e.firstName?.message}>
              <Input autoFocus autoComplete="off" {...form.register("firstName")} />
            </FormField>
            <FormField label="Last name" required error={e.lastName?.message}>
              <Input autoComplete="off" {...form.register("lastName")} />
            </FormField>
            <FormField label="Applying for" required error={e.gradeId?.message}>
              <NativeSelect placeholder={grades.isLoading ? "Loading classes…" : "Choose a class"} options={[...(grades.data ?? [])].sort((x, y) => x.level - y.level).map((g) => ({ value: g.id, label: g.name }))} {...form.register("gradeId")} />
            </FormField>
            <FormField label="Date of birth" error={e.dateOfBirth?.message}>
              <Input type="date" max={toInputDate(new Date())} {...form.register("dateOfBirth")} />
            </FormField>
            <FormField label="Gender">
              <NativeSelect placeholder="Not specified" options={GENDERS.map((g) => ({ value: g, label: humanize(g) }))} {...form.register("gender")} />
            </FormField>
            <FormField label="How did they hear about us?">
              <NativeSelect options={["Walk-in", "Phone", "Website", "Referral", "Social media", "Other"].map((s) => ({ value: s, label: s }))} {...form.register("source")} />
            </FormField>
          </fieldset>
          <fieldset className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
            <legend className="sr-only">Parent or guardian</legend>
            <p className="text-sm font-medium text-foreground sm:col-span-2">Parent or guardian</p>
            <FormField label="First name" required error={e.guardianFirstName?.message}>
              <Input autoComplete="off" {...form.register("guardianFirstName")} />
            </FormField>
            <FormField label="Last name" required error={e.guardianLastName?.message}>
              <Input autoComplete="off" {...form.register("guardianLastName")} />
            </FormField>
            <FormField label="Phone" error={e.guardianPhone?.message}>
              <Input type="tel" placeholder="+977 98XXXXXXXX" {...form.register("guardianPhone")} />
            </FormField>
            <FormField label="Email" error={e.guardianEmail?.message}>
              <Input type="email" autoComplete="off" {...form.register("guardianEmail")} />
            </FormField>
            <FormField label="Relationship">
              <NativeSelect options={["Mother", "Father", "Grandparent", "Guardian", "Other"].map((r) => ({ value: r, label: r }))} {...form.register("guardianRelationship")} />
            </FormField>
          </fieldset>
          <FormField label="Notes" error={e.notes?.message}>
            <Textarea placeholder="Optional" {...form.register("notes")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Add enquiry
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
