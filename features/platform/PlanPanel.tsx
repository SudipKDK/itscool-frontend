"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { platformApi } from "@/lib/api";
import { npr } from "@/lib/money";
import type { ModuleId, PlanId, PlatformSchoolDetail } from "@/lib/types";
import { Button, NativeSelect } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";

/** The school's plan and which optional modules it has. Switching a module off hides it everywhere in that school. */
export function PlanPanel({ school }: { school: PlatformSchoolDetail }) {
  const qc = useQueryClient();
  const catalog = useQuery({ queryKey: ["platform", "plans"], queryFn: () => platformApi.plans(), staleTime: Infinity });
  const saved = school.subscription;
  const [plan, setPlan] = useState<PlanId>(saved?.plan ?? "standard");
  const [modules, setModules] = useState<ModuleId[] | null>(saved?.modules ?? null);
  const chosen = modules ?? catalog.data?.defaultModules ?? [];
  const info = catalog.data?.plans.find((p) => p.id === plan);
  const over = !!info?.studentLimit && school.students > info.studentLimit;
  const dirty = !saved || saved.plan !== plan || [...saved.modules].sort().join() !== [...chosen].sort().join();

  const save = useMutation({
    mutationFn: () => platformApi.setSubscription(school.id, { plan, modules: chosen }),
    onSuccess: (s) => {
      qc.setQueryData(["platform-school", school.id], s);
      void qc.invalidateQueries({ queryKey: ["platform"] });
      toast.success(`${school.name} is on ${info?.name ?? plan}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Panel title="Plan and modules" description={saved ? undefined : "No plan yet: every module is on"}>
      <div className="space-y-4 p-5">
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-foreground">Plan</span>
          <NativeSelect
            value={plan}
            onChange={(e) => setPlan(e.target.value as PlanId)}
            options={(catalog.data?.plans ?? []).map((p) => ({ value: p.id, label: `${p.name} · ${p.pricePerMonth ? `${npr(p.pricePerMonth)} a month` : "free"}` }))}
          />
        </label>
        {info && (
          <p className={over ? "text-sm text-danger" : "text-sm text-secondary"}>
            {info.studentLimit === null ? "No student limit" : `${school.students} of ${info.studentLimit} students${over ? ": over the plan's limit" : ""}`}
          </p>
        )}
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-foreground">Modules</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {(catalog.data?.modules ?? []).map((m) => (
              <label key={m.id} className="flex items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={m.core || chosen.includes(m.id)}
                  disabled={m.core}
                  onChange={(e) => setModules(e.target.checked ? [...chosen, m.id] : chosen.filter((x) => x !== m.id))}
                />
                {m.name}
                {m.core && <span className="text-xs text-muted-foreground">Always on</span>}
              </label>
            ))}
          </div>
        </fieldset>
        <Button size="sm" disabled={!dirty || !catalog.data} loading={save.isPending} onClick={() => save.mutate()}>
          Save plan
        </Button>
      </div>
    </Panel>
  );
}
