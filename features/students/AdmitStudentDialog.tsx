"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { api, guardiansApi, studentsApi, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { GENDERS } from "@/lib/types";
import { toInputDate } from "@/lib/dates";
import { humanize } from "@/lib/utils";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, FormField, Input, NativeSelect } from "@/components/ui";

const optionalText = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const optionalEmail = z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address");

const admitSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required").max(100),
    lastName: z.string().trim().min(1, "Last name is required").max(100),
    admissionNumber: optionalText(50),
    email: optionalEmail,
    gender: z.enum(["", ...GENDERS]),
    dateOfBirth: z.string().refine((v) => !v || new Date(v) < new Date(), "Date of birth must be in the past"),
    sectionId: z.string(),
    rollNumber: optionalText(20),
    guardianMode: z.enum(["new", "existing", "none"]),
    guardianId: z.string(),
    relationship: optionalText(50),
    gFirstName: optionalText(100),
    gLastName: optionalText(100),
    gPhone: z.string().trim().refine((v) => !v || /^\+?[\d\s-]{7,20}$/.test(v), "Enter a phone number like +977 98XXXXXXXX"),
    gEmail: optionalEmail,
  })
  .superRefine((v, ctx) => {
    if (v.guardianMode === "existing" && !v.guardianId) ctx.addIssue({ code: "custom", path: ["guardianId"], message: "Choose a guardian" });
    if (v.guardianMode === "new") {
      if (!v.gFirstName) ctx.addIssue({ code: "custom", path: ["gFirstName"], message: "Guardian's first name is required" });
      if (!v.gLastName) ctx.addIssue({ code: "custom", path: ["gLastName"], message: "Guardian's last name is required" });
      if (!v.gPhone && !v.gEmail) ctx.addIssue({ code: "custom", path: ["gPhone"], message: "Add a phone number or email so the school can reach them" });
    }
    if (v.guardianMode !== "none" && !v.relationship) ctx.addIssue({ code: "custom", path: ["relationship"], message: "Relationship is required" });
  });

type AdmitValues = z.infer<typeof admitSchema>;

export type SectionOption = { id: string; name: string; grade: { name: string }; academicYear: { name: string; isCurrent: boolean } };

export function AdmitStudentDialog({ open, onOpenChange, sections, onAdmitted }: { open: boolean; onOpenChange: (v: boolean) => void; sections: SectionOption[]; onAdmitted: (id: string) => void }) {
  const { schoolId, can } = useAuth();
  const form = useForm<AdmitValues>({
    resolver: zodResolver(admitSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      admissionNumber: "",
      email: "",
      gender: "",
      dateOfBirth: "",
      sectionId: sections.find((s) => s.academicYear.isCurrent)?.id ?? "",
      rollNumber: "",
      guardianMode: "new",
      guardianId: "",
      relationship: "Mother",
      gFirstName: "",
      gLastName: "",
      gPhone: "",
      gEmail: "",
    },
  });
  const { register, setValue, formState, control } = form;
  const errors = formState.errors;
  const mode = useWatch({ control, name: "guardianMode" });
  const sectionId = useWatch({ control, name: "sectionId" });

  const guardians = useQuery({
    queryKey: ["guardians-select", schoolId],
    enabled: open && mode === "existing" && can("guardian.list"),
    queryFn: () => api.listAll((page) => guardiansApi.list({ pageSize: 100, page })),
  });

  const admit = useMutation({
    mutationFn: (v: AdmitValues) =>
      studentsApi.create({
        firstName: v.firstName,
        lastName: v.lastName,
        admissionNumber: v.admissionNumber || null,
        email: v.email || null,
        gender: v.gender || null,
        dateOfBirth: v.dateOfBirth || null,
        ...(v.sectionId && { enrollment: { sectionId: v.sectionId, rollNumber: v.rollNumber || null } }),
        ...(v.guardianMode === "existing" && {
          guardians: [{ guardianId: v.guardianId, relationship: v.relationship, isPrimary: true, isEmergencyContact: true, canPickUp: true }],
        }),
        ...(v.guardianMode === "new" && {
          guardians: [
            {
              relationship: v.relationship,
              isPrimary: true,
              isEmergencyContact: true,
              canPickUp: true,
              guardian: { firstName: v.gFirstName, lastName: v.gLastName, phone: v.gPhone || null, email: v.gEmail || null },
            },
          ],
        }),
      }),
    onSuccess: (student, v) => {
      toast.success(`${v.firstName} ${v.lastName} admitted`);
      onAdmitted(student.id);
      onOpenChange(false);
    },
    onError: (err: Error) => {
      // Field errors from the API (e.g. a taken admission number) land on their field.
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        for (const [field, message] of Object.entries(err.fields)) {
          if (field in form.getValues()) form.setError(field as keyof AdmitValues, { message });
        }
      }
      toast.error(err.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !admit.isPending && onOpenChange(o)}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Admit a student</DialogTitle>
          <DialogDescription>Creates the student, their enrollment and their guardian together. If anything fails, nothing is saved.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => admit.mutate(v))} className="space-y-6" noValidate>
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-medium text-foreground">Student</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="First name" required error={errors.firstName?.message}>
                <Input autoComplete="off" autoFocus {...register("firstName")} />
              </FormField>
              <FormField label="Last name" required error={errors.lastName?.message}>
                <Input autoComplete="off" {...register("lastName")} />
              </FormField>
              <FormField label="Admission number" error={errors.admissionNumber?.message} hint="Leave blank to add later">
                <Input placeholder="ADM-2026-001" className="font-mono" {...register("admissionNumber")} />
              </FormField>
              <FormField label="Student email" error={errors.email?.message}>
                <Input type="email" autoComplete="off" {...register("email")} />
              </FormField>
              <FormField label="Gender" error={errors.gender?.message}>
                <NativeSelect placeholder="Not specified" options={GENDERS.map((g) => ({ value: g, label: humanize(g) }))} {...register("gender")} />
              </FormField>
              <FormField label="Date of birth" error={errors.dateOfBirth?.message}>
                <Input type="date" max={toInputDate(new Date())} {...register("dateOfBirth")} />
              </FormField>
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-border pt-5">
            <legend className="sr-only">Enrollment</legend>
            <p className="text-sm font-medium text-foreground">Enrollment</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Class and section" error={errors.sectionId?.message}>
                <NativeSelect
                  placeholder="Don't enrol yet"
                  options={sections.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name} (${s.academicYear.name})` }))}
                  {...register("sectionId")}
                />
              </FormField>
              <FormField label="Roll number" error={errors.rollNumber?.message}>
                <Input disabled={!sectionId} {...register("rollNumber")} />
              </FormField>
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-border pt-5">
            <legend className="sr-only">Primary guardian</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">Primary guardian</p>
              <div className="inline-flex rounded-md border border-border p-0.5" role="radiogroup" aria-label="Guardian">
                {(["new", "existing", "none"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setValue("guardianMode", m, { shouldValidate: formState.isSubmitted })}
                    className="rounded px-2.5 py-1 text-xs font-medium text-secondary transition-colors duration-150 aria-checked:bg-primary aria-checked:text-on-primary"
                  >
                    {m === "new" ? "New guardian" : m === "existing" ? "Existing" : "Add later"}
                  </button>
                ))}
              </div>
            </div>

            {mode !== "none" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {mode === "existing" ? (
                  <FormField label="Guardian" required error={errors.guardianId?.message}>
                    <NativeSelect
                      placeholder={guardians.isLoading ? "Loading guardians…" : "Choose a guardian"}
                      options={(guardians.data?.data ?? []).map((g) => ({ value: g.id, label: `${g.firstName} ${g.lastName}${g.phone ? ` · ${g.phone}` : ""}` }))}
                      {...register("guardianId")}
                    />
                  </FormField>
                ) : (
                  <>
                    <FormField label="First name" required error={errors.gFirstName?.message}>
                      <Input autoComplete="off" {...register("gFirstName")} />
                    </FormField>
                    <FormField label="Last name" required error={errors.gLastName?.message}>
                      <Input autoComplete="off" {...register("gLastName")} />
                    </FormField>
                    <FormField label="Phone" error={errors.gPhone?.message}>
                      <Input type="tel" placeholder="+977 98XXXXXXXX" {...register("gPhone")} />
                    </FormField>
                    <FormField label="Email" error={errors.gEmail?.message}>
                      <Input type="email" autoComplete="off" {...register("gEmail")} />
                    </FormField>
                  </>
                )}
                <FormField label="Relationship" required error={errors.relationship?.message}>
                  <Input list="relationships" {...register("relationship")} />
                </FormField>
                <datalist id="relationships">
                  {["Mother", "Father", "Grandmother", "Grandfather", "Aunt", "Uncle", "Guardian"].map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            )}
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={admit.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={admit.isPending}>
              Admit student
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
