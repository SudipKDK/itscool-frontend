"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, MessageSquare, RotateCcw } from "lucide-react";
import { templatesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fillTemplate, smsParts } from "@/lib/sms";
import { cn } from "@/lib/utils";
import type { MessageTemplate } from "@/lib/types";
import { Badge, Button, ErrorState, FormField, Input, PageHeader, TableSkeleton, Textarea } from "@/components/ui";

type Draft = { subject: string; body: string };
const draftOf = (t: MessageTemplate): Draft => ({ subject: t.subject ?? "", body: t.body });

export function Templates() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const editable = can("template.update");
  const list = useQuery({ queryKey: ["templates", schoolId], queryFn: () => templatesApi.list() });
  const [selectedKey, setSelectedKey] = useState("");
  const templates = list.data?.templates ?? [];
  const selected = templates.find((t) => t.key === selectedKey) ?? templates[0];
  // Unsaved edits per template; a template without one shows what the server has.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const draft = selected ? (drafts[selected.key] ?? draftOf(selected)) : { subject: "", body: "" };
  const setDraft = (d: Draft) => selected && setDrafts({ ...drafts, [selected.key]: d });
  const clearDraft = (key: string) => setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== key)));
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const done = (t: MessageTemplate, msg: string) => {
    qc.setQueryData(["templates", schoolId], { ...list.data!, templates: templates.map((x) => (x.key === t.key ? t : x)) });
    clearDraft(t.key);
    toast.success(msg);
  };
  const save = useMutation({
    mutationFn: () => templatesApi.save(selected!.key, { subject: selected!.channel === "EMAIL" ? draft.subject : null, body: draft.body }),
    onSuccess: (t) => done(t, "Template saved"),
    onError: (e: Error) => toast.error(e.message),
  });
  const reset = useMutation({
    mutationFn: () => templatesApi.reset(selected!.key),
    onSuccess: () => {
      clearDraft(selected!.key);
      void list.refetch().then(() => toast.success("Back to the built-in wording"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (list.isLoading) return <TableSkeleton rows={4} />;
  if (list.error || !selected) return <ErrorState error={list.error ?? "No templates"} onRetry={() => void list.refetch()} />;

  const vars = list.data!.variables.filter((v) => selected.variables.includes(v.key));
  const sample = Object.fromEntries(vars.map((v) => [v.key, v.sample]));
  const filled = fillTemplate(draft.body, sample);
  const sms = smsParts(filled);
  const unknown = [...new Set([...`${draft.subject} ${draft.body}`.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).filter((k) => !(k in sample)))];
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(selected));

  const insert = (key: string) => {
    const el = bodyRef.current;
    const at = el?.selectionStart ?? draft.body.length;
    setDraft({ ...draft, body: `${draft.body.slice(0, at)}{${key}}${draft.body.slice(el?.selectionEnd ?? at)}` });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + key.length + 2, at + key.length + 2);
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Message templates" subtitle="The wording of the alerts families get automatically. SMS isn't connected yet: these go out in the app and by email" />

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="space-y-1" aria-label="Templates">
          {templates.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                onClick={() => setSelectedKey(t.key)}
                aria-current={t.key === selected.key ? "true" : undefined}
                className={cn("flex h-9 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm transition-colors duration-150", t.key === selected.key ? "bg-muted font-medium text-foreground ring-1 ring-inset ring-border" : "text-secondary hover:bg-muted hover:text-foreground")}
              >
                {t.channel === "SMS" ? <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> : <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                <span className="flex-1 truncate">{t.name}</span>
                {t.custom && <span className="text-2xs text-primary">Edited</span>}
              </button>
            </li>
          ))}
        </ul>

        <div className="grid gap-6 xl:grid-cols-2">
          <form
            className="space-y-4 rounded-lg border border-border bg-surface p-5 shadow-2xs"
            onSubmit={(e) => {
              e.preventDefault();
              if (dirty && !unknown.length) save.mutate();
            }}
          >
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-foreground">{selected.name}</h2>
              <Badge variant="neutral">{selected.channel === "SMS" ? "Short text" : "Email"}</Badge>
            </div>
            {selected.channel === "EMAIL" && (
              <FormField label="Subject">
                <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} maxLength={150} disabled={!editable} />
              </FormField>
            )}
            <FormField label="Message" error={unknown.length ? `This message can't fill ${unknown.map((u) => `{${u}}`).join(", ")}` : undefined}>
              <Textarea ref={bodyRef} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className="min-h-40 font-mono text-sm" maxLength={2000} disabled={!editable} />
            </FormField>
            {editable && (
              <>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-foreground">Insert</p>
                  <div className="flex flex-wrap gap-1.5">
                    {vars.map((v) => (
                      <button key={v.key} type="button" onClick={() => insert(v.key)} className="rounded-sm border border-border px-2 py-1 text-xs text-secondary transition-colors duration-150 hover:bg-muted hover:text-foreground">
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={!dirty || unknown.length > 0} loading={save.isPending}>
                    Save template
                  </Button>
                  {dirty && (
                    <Button type="button" variant="ghost" onClick={() => clearDraft(selected.key)}>
                      Discard changes
                    </Button>
                  )}
                  {selected.custom && !dirty && (
                    <Button type="button" variant="ghost" loading={reset.isPending} onClick={() => reset.mutate()}>
                      <RotateCcw className="h-4 w-4" aria-hidden />
                      Use the built-in wording
                    </Button>
                  )}
                </div>
              </>
            )}
          </form>

          <section aria-label="Preview" className="space-y-3">
            <p className="text-xs text-muted-foreground">How it reads, with sample details</p>
            {selected.channel === "SMS" ? (
              <>
                <div className="max-w-sm whitespace-pre-wrap rounded-xl rounded-bl-sm bg-muted px-4 py-3 text-sm text-foreground">{filled}</div>
                <p className={cn("text-xs", sms.parts > 1 ? "text-warning" : "text-secondary")} aria-live="polite">
                  {sms.length} characters, {sms.parts} {sms.parts === 1 ? "part" : "parts"} if sent as SMS ({sms.encoding}, {sms.perPart} per part)
                  {sms.encoding === "Unicode" && ". Nepali script halves what fits in one SMS"}
                </p>
              </>
            ) : (
              <div className="rounded-lg border border-border bg-surface shadow-2xs">
                <p className="border-b border-border px-4 py-2.5 text-sm font-medium text-foreground">{fillTemplate(draft.subject, sample) || "(no subject)"}</p>
                <p className="whitespace-pre-wrap px-4 py-3 text-sm text-foreground">{filled}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
