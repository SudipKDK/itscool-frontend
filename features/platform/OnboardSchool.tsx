"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { platformApi, ApiError } from "@/lib/api";
import { npr } from "@/lib/money";
import { ACCENT_PRESETS, accentVars, isHexColor } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Button, Card, FormField, Input } from "@/components/ui";
import type { ModuleId } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "School name must be at least 2 characters").max(100),
  brandColor: z.string().refine(isHexColor, "Use a hex colour like #0f766e"),
  adminEmail: z.email("Enter the principal's or admin's email").trim().toLowerCase(),
  planId: z.enum(["starter", "standard", "premium"]),
  modules: z.array(z.string()),
});
type Values = z.infer<typeof schema>;

const STEPS = [
  { id: "details", title: "School", fields: ["name"] },
  { id: "branding", title: "Branding", fields: ["brandColor"] },
  { id: "admin", title: "First admin", fields: ["adminEmail"] },
  { id: "plan", title: "Plan", fields: ["planId"] },
  { id: "modules", title: "Modules", fields: ["modules"] },
  { id: "review", title: "Review", fields: [] },
] as const;

export function OnboardSchool() {
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", brandColor: ACCENT_PRESETS[0], adminEmail: "", planId: "standard", modules: [] },
    mode: "onTouched",
  });
  const v = useWatch({ control: form.control });
  const errors = form.formState.errors;
  const current = STEPS[step]!;
  const catalog = useQuery({ queryKey: ["platform", "plans"], queryFn: () => platformApi.plans(), staleTime: Infinity });
  const PLANS = catalog.data?.plans ?? [];
  const MODULES = catalog.data?.modules ?? [];
  // Start from the platform's suggested modules once the catalogue arrives.
  useEffect(() => {
    if (catalog.data && !form.getValues("modules").length) form.setValue("modules", [...catalog.data.defaultModules]);
  }, [catalog.data, form]);

  const create = useMutation({
    mutationFn: async (values: Values) => {
      const school = await platformApi.createSchool({ name: values.name, brandColor: values.brandColor, adminEmail: values.adminEmail });
      await platformApi
        .setSubscription(school.id, { plan: values.planId, modules: values.modules as ModuleId[] })
        .catch(() => toast.error("The school was created, but its plan wasn't saved. Set it on the school's page."));
      return school;
    },
    onSuccess: (school, values) => {
      toast.success(`${school.name} is ready. ${values.adminEmail} can sign in and start setting it up.`);
      void qc.invalidateQueries({ queryKey: ["platform"] });
      router.push(`/platform/schools/${school.id}`);
    },
    onError: (err: Error) => {
      if (err instanceof ApiError && err.status === 404) {
        form.setError("adminEmail", { message: "No account uses this email yet. Ask them to sign up first." });
        setStep(STEPS.findIndex((s) => s.id === "admin"));
      } else toast.error(err.message);
    },
  });

  const next = async () => {
    if (await form.trigger(current.fields as unknown as (keyof Values)[])) setStep((s) => s + 1);
  };
  const preview = isHexColor(v.brandColor ?? "") ? accentVars(v.brandColor!, "light") : null;
  const plan = PLANS.find((p) => p.id === v.planId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/platform/schools" className="inline-flex items-center gap-1.5 rounded-md text-sm text-secondary hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Schools
      </Link>
      <header>
        <h1 className="text-2xl font-medium text-foreground">Onboard a school</h1>
        <p className="mt-1 text-sm text-secondary">Create the school and hand it to its first admin. Takes about a minute.</p>
      </header>

      <ol className="flex flex-wrap gap-x-1 gap-y-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1">
            <span
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
                i === step ? "bg-primary text-on-primary" : i < step ? "bg-primary-soft text-primary" : "bg-muted text-secondary"
              )}
              aria-current={i === step ? "step" : undefined}
            >
              {i < step ? <Check className="h-3 w-3" aria-hidden /> : <span className="tabular-nums">{i + 1}</span>}
              {s.title}
              <span className="sr-only">{i < step ? " (done)" : i === step ? " (current)" : ""}</span>
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-3 bg-border" aria-hidden />}
          </li>
        ))}
      </ol>

      <Card className="p-6">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (current.id === "review") void form.handleSubmit((values) => create.mutate(values))();
            else void next();
          }}
          className="space-y-6"
        >
          {current.id === "details" && (
            <StepBody title="What is the school called?" body="Families and staff see this name everywhere.">
              <FormField label="School name" required error={errors.name?.message}>
                <Input placeholder="e.g. Himalayan Valley Academy" autoFocus {...form.register("name")} />
              </FormField>
            </StepBody>
          )}

          {current.id === "branding" && (
            <StepBody title="Pick the school's colour" body="Used for buttons and highlights in their space. Any colour works: it's adjusted so text stays readable.">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Preset colours">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={v.brandColor === c}
                    aria-label={c}
                    onClick={() => form.setValue("brandColor", c, { shouldValidate: true })}
                    className={cn("flex h-9 w-9 items-center justify-center rounded-full border border-border", v.brandColor === c && "ring-2 ring-ring ring-offset-2 ring-offset-surface")}
                    style={{ backgroundColor: c }}
                  >
                    {v.brandColor === c && <Check className="h-4 w-4 text-white" aria-hidden />}
                  </button>
                ))}
              </div>
              <FormField label="Or a hex colour" error={errors.brandColor?.message}>
                <Input className="w-40 font-mono" maxLength={7} {...form.register("brandColor")} />
              </FormField>
              {preview && (
                <div className="flex items-center gap-3 rounded-lg border border-border bg-canvas p-4">
                  <span className="rounded-md px-3 py-1.5 text-sm font-medium" style={{ backgroundColor: preview.primary, color: preview.on }}>
                    {v.name || "School"} button
                  </span>
                  <span className="text-sm font-medium underline underline-offset-4" style={{ color: preview.primary }}>
                    A link
                  </span>
                </div>
              )}
            </StepBody>
          )}

          {current.id === "admin" && (
            <StepBody title="Who will run it?" body="Usually the principal or office head. They become the school's first admin and can invite everyone else.">
              <FormField label="Their email" required error={errors.adminEmail?.message} hint="They need an itscool account first: they can sign up free with this email.">
                <Input type="email" autoComplete="off" placeholder="principal@school.edu.np" autoFocus {...form.register("adminEmail")} />
              </FormField>
            </StepBody>
          )}

          {current.id === "plan" && (
            <StepBody title="Choose a plan" body="What the school is billed each month.">
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Plans">
                {PLANS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={v.planId === p.id}
                    onClick={() => form.setValue("planId", p.id)}
                    className={cn("rounded-lg border p-4 text-left transition-colors duration-150", v.planId === p.id ? "border-primary bg-primary-soft" : "border-border hover:bg-muted")}
                  >
                    <span className="block text-sm font-medium text-foreground">{p.name}</span>
                    <span className="mt-1 block text-lg font-medium tabular-nums text-foreground">{p.pricePerMonth ? `${npr(p.pricePerMonth)}` : "Free"}</span>
                    <span className="block text-xs text-muted-foreground">{p.pricePerMonth ? "per month" : "forever"}</span>
                    <span className="mt-2 block text-xs text-secondary">{p.blurb}</span>
                    <span className="mt-2 block text-xs text-secondary">{p.studentLimit ? `Up to ${p.studentLimit} students` : "No student limit"}</span>
                  </button>
                ))}
              </div>
            </StepBody>
          )}

          {current.id === "modules" && (
            <StepBody title="Which modules should they have?" body="Core modules are always on. Switched-off modules disappear from the school's menus.">
              <ul className="grid gap-2 sm:grid-cols-2">
                {MODULES.map((m) => (
                  <li key={m.id}>
                    <label className={cn("flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2.5 text-sm", m.core && "cursor-default opacity-80")}>
                      <input type="checkbox" value={m.id} disabled={m.core} defaultChecked={m.core || v.modules?.includes(m.id)} className="h-4 w-4 accent-primary" {...(m.core ? {} : form.register("modules"))} />
                      <span className="flex-1 text-foreground">{m.name}</span>
                      {m.core && <span className="text-xs text-muted-foreground">Always on</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </StepBody>
          )}

          {current.id === "review" && (
            <StepBody title="Ready to create?" body="You can change everything except the first admin from the school's page later.">
              <dl className="divide-y divide-border rounded-lg border border-border text-sm">
                <Review label="School" value={v.name ?? ""} onEdit={() => setStep(0)} />
                <Review
                  label="Colour"
                  value={
                    <span className="inline-flex items-center gap-2">
                      <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: v.brandColor }} aria-hidden />
                      <span className="font-mono">{v.brandColor}</span>
                    </span>
                  }
                  onEdit={() => setStep(1)}
                />
                <Review label="First admin" value={v.adminEmail ?? ""} onEdit={() => setStep(2)} />
                <Review label="Plan" value={plan?.name ?? ""} onEdit={() => setStep(3)} />
                <Review label="Modules" value={MODULES.filter((m) => m.core || v.modules?.includes(m.id)).map((m) => m.name).join(", ")} onEdit={() => setStep(4)} />
              </dl>
            </StepBody>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || create.isPending}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back
            </Button>
            <Button type="submit" loading={create.isPending}>
              {current.id === "review" ? "Create school" : "Continue"}
              {current.id !== "review" && <ArrowRight className="h-4 w-4" aria-hidden />}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function StepBody({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-lg font-medium text-foreground">{title}</legend>
      {body && <p className="text-sm text-secondary">{body}</p>}
      {children}
    </fieldset>
  );
}

function Review({ label, value, onEdit }: { label: string; value: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-foreground">{value}</dd>
      <button type="button" onClick={onEdit} className="rounded text-xs font-medium text-primary hover:underline">
        Edit
      </button>
    </div>
  );
}
