"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui";

export type PickedStudent = { id: string; name: string; className: string | null };

/** Search-as-you-type over the real student list (the server searches; up to 8 matches shown). */
export function StudentPicker({ onPick, exclude = [] }: { onPick: (s: PickedStudent) => void; exclude?: string[] }) {
  const { schoolId } = useAuth();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const found = useQuery({ queryKey: ["student-picker", schoolId, term], enabled: term.length >= 2, queryFn: () => studentsApi.list({ search: term, pageSize: 8, status: "ACTIVE" }) });
  const rows = (found.data?.data ?? []).filter((s) => !exclude.includes(s.id));

  return (
    <div className="space-y-1.5">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a student's name or admission no." aria-label="Find a student" type="search" autoComplete="off" />
      {term.length >= 2 && (
        <ul className="max-h-56 overflow-y-auto rounded-md border border-border" role="listbox" aria-label="Matching students">
          {found.isLoading ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">Searching…</li>
          ) : rows.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">No matching students</li>
          ) : (
            rows.map((s) => {
              const e = s.enrollments[0];
              const picked = { id: s.id, name: `${s.firstName} ${s.lastName}`, className: e ? `${e.section.grade.name} – ${e.section.name}` : null };
              return (
                <li key={s.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(picked);
                      setQ("");
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-muted"
                  >
                    <span className="truncate font-medium text-foreground">{picked.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{picked.className ?? s.admissionNumber}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
