"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronDown, Eye, Megaphone, Pencil, Plus, Trash2, Users } from "lucide-react";
import { academicApi, commsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useOpenFromUrl } from "@/lib/useOpenFromUrl";
import { useInvalidateUnread } from "@/lib/unread";
import { formatDate, formatRelative } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { Announcement, NoticeReader, NoticeRole, Section } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { cn } from "@/lib/utils";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  Textarea,
} from "@/components/ui";

const ROLE_LABEL: Record<NoticeRole, string> = { STUDENT: "Students", GUARDIAN: "Guardians", TEACHER: "Staff" };
const readersLabel = (roles: NoticeRole[]) => roles.map((r) => ROLE_LABEL[r].toLowerCase()).join(" and ");
const audienceLabel = (a: Announcement) =>
  a.audience === "SCHOOL" ? "Whole school" : a.audience === "GRADE" ? a.grade?.name ?? "A class" : a.section ? `${a.section.grade.name} – ${a.section.name}` : "A section";

export function Notices() {
  const { schoolId, can, me, rolesInSchool } = useAuth();
  const isAdmin = rolesInSchool.includes("SCHOOL_ADMIN");
  // Teachers post only to the sections they're class teacher of (the API enforces it too).
  const sections = useQuery({ queryKey: ["sections", schoolId], enabled: !isAdmin && can("announcement.create"), queryFn: () => academicApi.listSections() });
  const classSections = isAdmin ? null : (sections.data ?? []).filter((s) => s.academicYear.isCurrent && s.classTeacher?.user.id === me?.id);
  const canPost = can("announcement.create") && (isAdmin || (classSections?.length ?? 0) > 0);
  const qc = useQueryClient();
  const invalidateUnread = useInvalidateUnread();
  const [url, setUrl] = useUrlState({ show: "", page: "1" });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [composing, setComposing] = useOpenFromUrl(); // the dashboard's "Post a notice"
  const [editingNotice, setEditing] = useState<Announcement | "new" | null>(null);
  const editing = editingNotice ?? (composing ? "new" : null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [readers, setReaders] = useState<Announcement | null>(null);
  const page = Math.max(1, Number(url.page) || 1);
  const unreadOnly = url.show === "unread";
  const key = ["announcements", schoolId, page, unreadOnly];

  const list = useQuery({ queryKey: key, queryFn: () => commsApi.listAnnouncements({ page, pageSize: 20, ...(unreadOnly && { unread: true }) }), placeholderData: keepPreviousData });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["announcements", schoolId] });
    void qc.invalidateQueries({ queryKey: ["dashboard-notices", schoolId] });
    invalidateUnread();
  };
  const read = useMutation({ mutationFn: (id: string) => commsApi.markAnnouncementRead(id), onSuccess: refresh });
  const del = useMutation({
    mutationFn: (id: string) => commsApi.deleteAnnouncement(id),
    onSuccess: () => {
      toast.success("Notice deleted");
      setDeleting(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;
  const toggle = (a: Announcement) => {
    setExpanded((x) => (x === a.id ? null : a.id));
    if (!a.readAt) read.mutate(a.id); // opening it is reading it
  };
  const mine = (a: Announcement) => isAdmin || (!!a.authorId && a.authorId === me?.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Notices</h1>
          <p className="mt-1 text-sm text-secondary">{meta?.unread ? `${formatNumber(meta.unread)} unread` : "You're up to date"}</p>
        </div>
        {canPost && (
          <Button onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" aria-hidden />
            New notice
          </Button>
        )}
      </header>

      <div className="inline-flex rounded-md border border-border p-0.5" role="radiogroup" aria-label="Show">
        {[
          ["", "All"],
          ["unread", "Unread"],
        ].map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={url.show === v}
            onClick={() => setUrl({ show: v, page: "1" })}
            className="rounded px-3 py-1 text-sm font-medium text-secondary transition-colors duration-150 aria-checked:bg-primary aria-checked:text-on-primary"
          >
            {label}
          </button>
        ))}
      </div>

      {list.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
          <Megaphone className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium text-foreground">{unreadOnly ? "No unread notices" : "No notices yet"}</p>
          <p className="mt-1 max-w-sm text-sm text-secondary">
            {unreadOnly ? "You've read everything." : canPost ? (isAdmin ? "Post one to the whole school, a class or a section. Families see it in their portal." : "Post one to your class. Its students and families see it in their portal.") : "Notices from the school appear here."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-2xs">
          {rows.map((a) => {
            const open = expanded === a.id;
            return (
              <li key={a.id}>
                <button type="button" onClick={() => toggle(a)} aria-expanded={open} className="flex w-full items-start gap-3 px-5 py-4 text-left transition-colors duration-150 hover:bg-muted/50">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", a.readAt ? "bg-transparent" : "bg-primary")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm text-foreground", !a.readAt && "font-medium")}>
                      {a.title}
                      {!a.readAt && <span className="sr-only"> (unread)</span>}
                    </span>
                    <span className={cn("mt-0.5 block text-sm text-secondary", !open && "line-clamp-1")}>{open ? null : a.body}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" aria-hidden />
                        {audienceLabel(a)}
                        {a.roles?.length > 0 && ` · for ${readersLabel(a.roles)}`}
                      </span>
                      <span title={formatDate(a.createdAt, "d MMM yyyy, HH:mm")}>{formatRelative(a.createdAt)}</span>
                      {a.author && <span>{a.author.email}</span>}
                      {can("announcement.create") && a.readCount !== undefined && (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3" aria-hidden />
                          Read by {formatNumber(a.readCount)}
                        </span>
                      )}
                    </span>
                  </span>
                  <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150", open && "rotate-180")} aria-hidden />
                </button>
                {open && (
                  <div className="px-5 pb-4 pl-10 animate-fade-in">
                    <p className="whitespace-pre-wrap text-sm text-foreground">{a.body}</p>
                    {((mine(a) && (can("announcement.update") || can("announcement.delete"))) || (can("announcement.create") && a.readCount !== undefined)) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {can("announcement.create") && a.readCount !== undefined && (
                          <Button size="sm" variant="outline" onClick={() => setReaders(a)}>
                            <Eye className="h-3.5 w-3.5" aria-hidden />
                            Who has read it
                          </Button>
                        )}
                        {mine(a) && can("announcement.update") && (
                          <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            Edit
                          </Button>
                        )}
                        {mine(a) && can("announcement.delete") && (
                          <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" onClick={() => setDeleting(a)}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            Delete
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {meta && meta.totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between text-sm text-secondary">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setUrl({ page: String(page - 1) })}>
            Newer
          </Button>
          <span className="tabular-nums">
            Page {page} of {meta.totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= meta.totalPages} onClick={() => setUrl({ page: String(page + 1) })}>
            Older
          </Button>
        </nav>
      )}

      {readers && <ReadersDialog notice={readers} onClose={() => setReaders(null)} />}
      {editing && (editing !== "new" || canPost) && (
        <NoticeDialog
          notice={editing === "new" ? null : editing}
          classSections={classSections}
          onClose={() => {
            setEditing(null);
            setComposing(false);
          }}
          onSaved={refresh}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.title ?? ""}"?`}
        description="It disappears for everyone who could see it, including families."
        confirmLabel="Delete notice"
        loading={del.isPending}
        onConfirm={() => deleting && del.mutate(deleting.id)}
      />
    </div>
  );
}

const READER_ROLE: Record<NoticeReader["role"], string> = { STUDENT: "Student", GUARDIAN: "Guardian", TEACHER: "Teacher", STAFF: "Staff" };

function ReadersDialog({ notice, onClose }: { notice: Announcement; onClose: () => void }) {
  const { schoolId } = useAuth();
  const q = useQuery({ queryKey: ["notice-readers", schoolId, notice.id], queryFn: () => commsApi.announcementReaders(notice.id) });
  const list = (people: NoticeReader[], empty: string) =>
    people.length === 0 ? (
      <p className="px-1 py-2 text-sm text-muted-foreground">{empty}</p>
    ) : (
      <ul className="divide-y divide-border">
        {people.map((p) => (
          <li key={p.userId} className="flex items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate text-foreground">{p.name}</span>
            <span className="text-xs text-muted-foreground">{READER_ROLE[p.role]}</span>
            {p.readAt && <span className="w-24 text-right text-xs text-muted-foreground" title={formatDate(p.readAt, "d MMM yyyy, HH:mm")}>{formatRelative(p.readAt)}</span>}
          </li>
        ))}
      </ul>
    );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Who has read “{notice.title}”</DialogTitle>
          <DialogDescription>People with a portal login it was meant for. Those without a login don’t see notices online.</DialogDescription>
        </DialogHeader>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : !q.data ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="max-h-[60vh] space-y-4 overflow-y-auto">
            <section>
              <h3 className="mb-1 text-xs font-medium text-muted-foreground">Not read yet · {formatNumber(q.data.notRead.length)}</h3>
              {list(q.data.notRead, "Everyone it was meant for has read it.")}
            </section>
            <section>
              <h3 className="mb-1 text-xs font-medium text-muted-foreground">Read · {formatNumber(q.data.read.length)}</h3>
              {list(q.data.read, "No one has read it yet.")}
            </section>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const schema = z
  .object({
    title: z.string().trim().min(3, "Give it a short title").max(150),
    body: z.string().trim().min(1, "Write the notice").max(5000),
    audience: z.enum(["SCHOOL", "GRADE", "SECTION"]),
    roles: z.array(z.enum(["STUDENT", "GUARDIAN", "TEACHER"])),
    gradeId: z.string(),
    sectionId: z.string(),
  })
  .refine((v) => v.audience !== "GRADE" || v.gradeId, { path: ["gradeId"], message: "Choose the class" })
  .refine((v) => v.audience !== "SECTION" || v.sectionId, { path: ["sectionId"], message: "Choose the section" });
type Values = z.infer<typeof schema>;

function NoticeDialog({
  notice,
  classSections,
  onClose,
  onSaved,
}: {
  notice: Announcement | null;
  /** For teachers: the only sections they may post to. null: an admin, anywhere. */
  classSections: Section[] | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { schoolId } = useAuth();
  const grades = useQuery({ queryKey: ["grades", schoolId], enabled: !notice, queryFn: () => academicApi.listGrades() });
  const sections = useQuery({ queryKey: ["sections", schoolId], enabled: !notice, queryFn: () => academicApi.listSections() });
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: notice?.title ?? "",
      body: notice?.body ?? "",
      audience: notice?.audience ?? (classSections ? "SECTION" : "SCHOOL"),
      roles: [],
      gradeId: notice?.grade?.id ?? "",
      sectionId: notice?.section?.id ?? (classSections?.length === 1 ? classSections[0]!.id : ""),
    },
  });
  const audience = useWatch({ control: form.control, name: "audience" });
  const gradeId = useWatch({ control: form.control, name: "gradeId" });
  const sectionId = useWatch({ control: form.control, name: "sectionId" });
  const roles = useWatch({ control: form.control, name: "roles" });
  const e = form.formState.errors;
  const current = (classSections ?? sections.data ?? []).filter((s) => s.academicYear.isCurrent).sort((a, b) => a.grade.level - b.grade.level || a.name.localeCompare(b.name));
  const reach =
    audience === "SCHOOL"
      ? "Every staff member, student and family in the school"
      : audience === "GRADE"
        ? gradeId
          ? `Staff, plus students and families in ${grades.data?.find((g) => g.id === gradeId)?.name}`
          : "Pick a class"
        : sectionId
          ? (() => {
              const s = current.find((x) => x.id === sectionId);
              return s ? `Staff, plus the ${s._count.enrollments} students of ${s.grade.name} – ${s.name} and their families` : "";
            })()
          : "Pick a section";

  const save = useMutation({
    mutationFn: (v: Values) =>
      notice
        ? commsApi.updateAnnouncement(notice.id, { title: v.title, body: v.body })
        : commsApi.createAnnouncement({ title: v.title, body: v.body, audience: v.audience, roles: v.roles, ...(v.audience === "GRADE" && { gradeId: v.gradeId }), ...(v.audience === "SECTION" && { sectionId: v.sectionId }) }),
    onSuccess: () => {
      toast.success(notice ? "Notice updated" : "Notice posted. It's in everyone's portal now.");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{notice ? "Edit notice" : "New notice"}</DialogTitle>
          <DialogDescription>{notice ? "Who it goes to can't change after posting." : "Families see it in their portal right away."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
          {!notice && (
            <fieldset className="space-y-3">
              <legend className="mb-1.5 text-xs font-medium text-foreground">Who should see it?</legend>
              <div className={cn("grid gap-2 sm:grid-cols-3", classSections && "hidden")}>
                {(
                  [
                    ["SCHOOL", "Whole school"],
                    ["GRADE", "A class"],
                    ["SECTION", "A section"],
                  ] as const
                ).map(([v, label]) => (
                  <label key={v} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm", audience === v ? "border-primary bg-primary-soft text-primary" : "border-border text-secondary hover:bg-muted")}>
                    <input type="radio" value={v} className="accent-primary" {...form.register("audience")} />
                    {label}
                  </label>
                ))}
              </div>
              {audience === "GRADE" && (
                <FormField label="Class" required error={e.gradeId?.message}>
                  <NativeSelect placeholder="Choose a class" options={[...(grades.data ?? [])].sort((a, b) => a.level - b.level).map((g) => ({ value: g.id, label: g.name }))} {...form.register("gradeId")} />
                </FormField>
              )}
              {audience === "SECTION" && (
                <FormField label="Section" required error={e.sectionId?.message}>
                  <NativeSelect placeholder="Choose a section" options={current.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))} {...form.register("sectionId")} />
                </FormField>
              )}
              <fieldset>
                <legend className="mb-1.5 text-xs font-medium text-foreground">Who can read it?</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {(Object.keys(ROLE_LABEL) as NoticeRole[]).map((r) => (
                    <label key={r} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm text-secondary">
                      <input type="checkbox" value={r} className="h-4 w-4 accent-primary" {...form.register("roles")} />
                      {ROLE_LABEL[r]}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Tick none to show it to everyone. Admins always see it.</p>
              </fieldset>
              <p className="flex items-center gap-1.5 text-xs text-secondary" aria-live="polite">
                <Users className="h-3.5 w-3.5" aria-hidden />
                {reach}
                {roles?.length > 0 && ` (${readersLabel(roles)} only)`}
              </p>
            </fieldset>
          )}
          <FormField label="Title" required error={e.title?.message}>
            <Input placeholder="e.g. School closed on Friday for Tihar" autoFocus maxLength={150} {...form.register("title")} />
          </FormField>
          <FormField label="Notice" required error={e.body?.message}>
            <Textarea className="min-h-40" placeholder="What families and staff need to know, and by when." maxLength={5000} {...form.register("body")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              {notice ? "Save changes" : "Post notice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
