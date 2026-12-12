"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, MessageSquare, PenSquare, Send, Users } from "lucide-react";
import { academicApi, guardiansApi, messagesApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatRelative } from "@/lib/dates";
import { useInvalidateUnread } from "@/lib/unread";
import { useUrlState } from "@/lib/useUrlState";
import { cn, getInitials } from "@/lib/utils";
import type { MessageThreadSummary, Section } from "@/lib/types";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, EmptyState, ErrorState, FormField, NativeSelect, PageHeader, TableSkeleton, Textarea } from "@/components/ui";
import { StudentPicker, type PickedStudent } from "@/features/services/StudentPicker";

const DEFAULTS = { thread: "" };

/** Who the conversation is with, from where the viewer sits. */
const counterpart = (t: Pick<MessageThreadSummary, "side" | "guardian" | "student">) => (t.side === "school" ? t.guardian.name : "School staff");
const about = (t: Pick<MessageThreadSummary, "student">) => `${t.student.name}${t.student.className ? ` · ${t.student.className}` : ""}`;

export function Messages() {
  const { schoolId, can, me, rolesInSchool } = useAuth();
  const qc = useQueryClient();
  const invalidateUnread = useInvalidateUnread();
  const [url, setUrl] = useUrlState(DEFAULTS);
  const openId = url.thread || null;
  const [starting, setStarting] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  // Class teachers (and admins) can write to every family in a class at once.
  const isAdmin = rolesInSchool.includes("SCHOOL_ADMIN");
  const sections = useQuery({ queryKey: ["sections", schoolId], enabled: can("message.send") && (isAdmin || rolesInSchool.includes("TEACHER")), queryFn: () => academicApi.listSections() });
  const classes = (sections.data ?? []).filter((s) => s.academicYear.isCurrent && (isAdmin || s.classTeacher?.user.id === me?.id));

  const threads = useQuery({ queryKey: ["message-threads", schoolId], queryFn: () => messagesApi.threads(), refetchInterval: 30_000 });
  const list = threads.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        subtitle="Private conversations between staff and families about one child"
        actions={
          can("message.send") && (
            <div className="flex flex-wrap gap-2">
              {classes.length > 0 && (
                <Button variant="outline" onClick={() => setBroadcasting(true)}>
                  <Users className="h-4 w-4" aria-hidden />
                  Message a class
                </Button>
              )}
              <Button onClick={() => setStarting(true)}>
                <PenSquare className="h-4 w-4" aria-hidden />
                New message
              </Button>
            </div>
          )
        }
      />

      {threads.isLoading ? (
        <TableSkeleton rows={5} />
      ) : threads.error ? (
        <ErrorState error={threads.error} onRetry={() => void threads.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState icon={<MessageSquare />} title="No conversations yet" description="Start one about a child, and replies arrive here." />
      ) : (
        <div className="grid min-h-128 overflow-hidden rounded-lg border border-border bg-surface shadow-2xs md:grid-cols-[20rem_minmax(0,1fr)]">
          <ul className={cn("divide-y divide-border border-border md:border-r md:overflow-y-auto", openId && "hidden md:block")} aria-label="Conversations">
            {list.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setUrl({ thread: t.id })}
                  aria-current={t.id === openId ? "true" : undefined}
                  className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-muted/60", t.id === openId && "bg-muted")}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-2xs font-medium text-secondary" aria-hidden>
                    {getInitials(counterpart(t))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm text-foreground", t.unread > 0 && "font-medium")}>{counterpart(t)}</span>
                      <span className="shrink-0 text-2xs text-muted-foreground">{formatRelative(t.lastMessageAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{about(t)}</span>
                    <span className="flex items-center gap-2">
                      <span className={cn("block min-w-0 flex-1 truncate text-xs", t.unread ? "text-foreground" : "text-secondary")}>
                        {t.lastMessage?.mine && "You: "}
                        {t.lastMessage?.body}
                      </span>
                      {t.unread > 0 && <span className="font-mono text-2xs tabular-nums text-primary">{t.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {openId ? (
            <Conversation
              key={openId}
              id={openId}
              onBack={() => setUrl({ thread: "" })}
              onChanged={() => {
                void qc.invalidateQueries({ queryKey: ["message-threads", schoolId] });
                invalidateUnread();
              }}
            />
          ) : (
            <div className="hidden flex-col items-center justify-center p-8 text-center md:flex">
              <MessageSquare className="mb-3 h-6 w-6 text-muted-foreground" aria-hidden />
              <p className="text-sm text-secondary">Choose a conversation</p>
            </div>
          )}
        </div>
      )}

      {starting && (
        <NewMessage
          onClose={() => setStarting(false)}
          onSent={(id) => {
            setStarting(false);
            setUrl({ thread: id });
            void qc.invalidateQueries({ queryKey: ["message-threads", schoolId] });
          }}
        />
      )}
      {broadcasting && (
        <MessageClass
          classes={classes}
          onClose={() => setBroadcasting(false)}
          onSent={() => {
            setBroadcasting(false);
            void qc.invalidateQueries({ queryKey: ["message-threads", schoolId] });
          }}
        />
      )}
    </div>
  );
}

function Conversation({ id, onBack, onChanged }: { id: string; onBack: () => void; onChanged: () => void }) {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const key = ["message-thread", schoolId, id];
  const thread = useQuery({ queryKey: key, queryFn: () => messagesApi.thread(id), refetchInterval: 15_000 });
  const [text, setText] = useState("");
  const endRef = useRef<HTMLLIElement>(null);
  const count = thread.data?.messages.length ?? 0;

  // Opening (or receiving into) a conversation marks it read.
  useEffect(() => {
    if (!count) return;
    void messagesApi.markRead(id).then(onChanged, () => undefined);
    endRef.current?.scrollIntoView({ block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per new message, not per render
  }, [id, count]);

  const send = useMutation({
    mutationFn: () => messagesApi.reply(id, text.trim()),
    onSuccess: (t) => {
      qc.setQueryData(key, t);
      setText("");
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (thread.isLoading) return <div className="p-6"><TableSkeleton rows={3} /></div>;
  if (thread.error || !thread.data) return <div className="p-6"><ErrorState error={thread.error} onRetry={() => void thread.refetch()} /></div>;
  const t = thread.data;

  return (
    <section className="flex min-h-128 flex-col" aria-label={`Conversation with ${counterpart(t)}`}>
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onBack} aria-label="Back to conversations">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{counterpart(t)}</p>
          <p className="truncate text-xs text-muted-foreground">
            About {about(t)}
            {t.side === "school" && !t.guardian.hasAccount && " · email only: they can read this but can't reply"}
          </p>
        </div>
      </header>
      <ol className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {t.messages.map((m, i) => (
          <li key={m.id} ref={i === t.messages.length - 1 ? endRef : undefined} className={cn("flex flex-col", m.mine ? "items-end" : "items-start")}>
            {!m.mine && <span className="mb-0.5 text-2xs text-muted-foreground">{m.sender}</span>}
            <p className={cn("max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2 text-sm sm:max-w-md", m.mine ? "rounded-br-sm bg-primary text-on-primary" : "rounded-bl-sm bg-muted text-foreground")}>{m.body}</p>
            <span className="mt-0.5 text-2xs text-muted-foreground">{formatRelative(m.at)}</span>
          </li>
        ))}
      </ol>
      {can("message.send") && (
        <form
          className="flex items-end gap-2 border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) send.mutate();
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (text.trim() && !send.isPending) send.mutate();
              }
            }}
            placeholder={`Write to ${counterpart(t).split(" ")[0]}`}
            aria-label="Message"
            className="min-h-10 flex-1 resize-none"
            rows={1}
            maxLength={2000}
          />
          <Button type="submit" size="icon" disabled={!text.trim()} loading={send.isPending} aria-label="Send">
            {!send.isPending && <Send className="h-4 w-4" />}
          </Button>
        </form>
      )}
    </section>
  );
}

/** Staff pick a student, then which of their guardians; a family picks one of their own children. */
function NewMessage({ onClose, onSent }: { onClose: () => void; onSent: (threadId: string) => void }) {
  const { schoolId, can } = useAuth();
  const staff = can("student.list");
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [pickedGuardian, setGuardianId] = useState("");
  const [pickedChild, setChildId] = useState("");
  const [body, setBody] = useState("");

  const detail = useQuery({ queryKey: ["student", schoolId, student?.id], enabled: staff && !!student, queryFn: () => studentsApi.get(student!.id) });
  const family = useQuery({ queryKey: ["guardian-me", schoolId], enabled: !staff, queryFn: () => guardiansApi.me() });
  const guardians = detail.data?.guardians ?? [];
  // Without a portal account or an email, a message has nowhere to go.
  const reachable = (g: (typeof guardians)[number]) => !!g.guardian.userId || !!g.guardian.email;
  const children = family.data?.students ?? [];

  // The first guardian and child are preselected until someone picks another.
  const guardianId = guardians.some((g) => g.guardian.id === pickedGuardian && reachable(g)) ? pickedGuardian : (guardians.find(reachable)?.guardian.id ?? "");
  const childId = pickedChild || (children[0]?.student.id ?? "");

  const start = useMutation({
    mutationFn: () => (staff ? messagesApi.start({ studentId: student!.id, guardianId, body: body.trim() }) : messagesApi.start({ studentId: childId, body: body.trim() })),
    onSuccess: (t) => {
      toast.success("Message sent");
      onSent(t.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const ready = body.trim() && (staff ? student && guardianId : childId);

  return (
    <Dialog open onOpenChange={(o) => !o && !start.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>{staff ? "To a guardian, about one student." : "To the school, about your child."}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) start.mutate();
          }}
        >
          {staff ? (
            student ? (
              <>
                <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <span>
                    <span className="font-medium text-foreground">{student.name}</span>
                    {student.className && <span className="text-muted-foreground"> · {student.className}</span>}
                  </span>
                  <Button type="button" size="xs" variant="ghost" onClick={() => setStudent(null)}>
                    Change
                  </Button>
                </div>
                <FormField
                  label="To"
                  required
                  error={detail.data && !guardians.length ? "No guardian is on record for this student" : detail.data && !guardians.some(reachable) ? "No guardian has an email or a portal account. Add one on the guardian's page first." : undefined}
                >
                  <NativeSelect
                    value={guardianId}
                    onChange={(e) => setGuardianId(e.target.value)}
                    options={guardians.map((g) => ({
                      value: g.guardian.id,
                      label: `${g.guardian.firstName} ${g.guardian.lastName} (${g.relationship.toLowerCase()})${g.guardian.userId ? "" : g.guardian.email ? " · email only" : " · no email or account"}`,
                      disabled: !reachable(g),
                    }))}
                  />
                </FormField>
              </>
            ) : (
              <FormField label="About" required>
                <StudentPicker onPick={setStudent} />
              </FormField>
            )
          ) : (
            <FormField label="About" required>
              <NativeSelect value={childId} onChange={(e) => setChildId(e.target.value)} options={children.map((c) => ({ value: c.student.id, label: `${c.student.firstName} ${c.student.lastName}` }))} />
            </FormField>
          )}
          <FormField label="Message" required>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-28" maxLength={2000} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={start.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready} loading={start.isPending}>
              <Send className="h-4 w-4" aria-hidden />
              Send
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One message to every family in a class; each family gets it in its own conversation, so replies stay private. */
function MessageClass({ classes, onClose, onSent }: { classes: Section[]; onClose: () => void; onSent: () => void }) {
  const sorted = [...classes].sort((a, b) => a.grade.level - b.grade.level || a.name.localeCompare(b.name));
  const [sectionId, setSectionId] = useState(sorted.length === 1 ? sorted[0]!.id : "");
  const [body, setBody] = useState("");
  const send = useMutation({
    mutationFn: () => messagesApi.broadcast(sectionId, body.trim()),
    onSuccess: (r) => {
      toast.success(`Sent to ${r.sent} ${r.sent === 1 ? "family" : "families"}${r.skipped ? `. ${r.skipped} guardian${r.skipped === 1 ? " has" : "s have"} no email or portal account and didn't get it.` : ""}`);
      onSent();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const section = sorted.find((s) => s.id === sectionId);

  return (
    <Dialog open onOpenChange={(o) => !o && !send.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message a class</DialogTitle>
          <DialogDescription>Each family gets it in their own conversation with the school, so replies stay private.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (sectionId && body.trim()) send.mutate();
          }}
        >
          <FormField label="Class" required hint={section ? `The guardians of ${section._count.enrollments} students` : undefined}>
            <NativeSelect value={sectionId} onChange={(e) => setSectionId(e.target.value)} placeholder="Choose a class" options={sorted.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))} />
          </FormField>
          <FormField label="Message" required>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-28" maxLength={2000} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={send.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={send.isPending} disabled={!sectionId || !body.trim()}>
              <Send className="h-4 w-4" aria-hidden />
              Send to all families
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
