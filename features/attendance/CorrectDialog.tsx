"use client";

import { useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { attendanceApi } from "@/lib/api";
import { ATTENDANCE, type Register } from "@/lib/types";
import { AlertBanner, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, FormField, Input, NativeSelect } from "@/components/ui";
import { ORDER, STATUS } from "./status";

const schema = z.object({
  status: z.enum(ATTENDANCE),
  remark: z.string().trim().max(200),
  reason: z.string().trim().min(3, "Say why, in a few words (at least 3 characters)").max(200),
});
type Values = z.infer<typeof schema>;

/** Changing a submitted register: needs a reason, which goes into the audit log. */
export function CorrectDialog({
  sectionId,
  date,
  student,
  onClose,
  onDone,
}: {
  sectionId: string;
  date: string;
  student: Register["students"][number];
  onClose: () => void;
  onDone: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { status: student.status ?? "PRESENT", remark: student.remark ?? "", reason: "" },
  });
  const status = useWatch({ control: form.control, name: "status" });
  const errors = form.formState.errors;

  const correct = useMutation({
    mutationFn: (v: Values) => attendanceApi.correctRecord(sectionId, date, student.id, { status: v.status, remark: v.remark || null, reason: v.reason }),
    onSuccess: () => {
      toast.success("Correction saved");
      onDone();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !correct.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            Correct {student.firstName} {student.lastName}
          </DialogTitle>
          <DialogDescription>This register is submitted, so the change and your reason are kept in the audit log.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => correct.mutate(v))} className="space-y-4" noValidate>
          <FormField label="Status" required>
            <NativeSelect options={ORDER.map((s) => ({ value: s, label: STATUS[s].label }))} {...form.register("status")} />
          </FormField>
          {status === "ABSENT" && student.status !== "ABSENT" && (
            <AlertBanner tone="warning">Their family will be told about the absence.</AlertBanner>
          )}
          <FormField label="Remark" error={errors.remark?.message}>
            <Input {...form.register("remark")} />
          </FormField>
          <FormField label="Reason for the change" required error={errors.reason?.message}>
            <Input placeholder="e.g. Arrived after the register, with a note" autoFocus {...form.register("reason")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={correct.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={correct.isPending}>
              Save correction
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
