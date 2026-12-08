"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { financeApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { todayIso } from "@/lib/dates";
import { npr, toPaisa } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/types";
import { humanize } from "@/lib/utils";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, FormField, Input, NativeSelect } from "@/components/ui";

export type PayableInvoice = { id: string; number: string; balance: number; student: { name: string } };

/** Methods where a missing reference makes the payment untraceable later. */
const NEEDS_REFERENCE = ["CHEQUE", "BANK_TRANSFER"];

const schemaFor = (balance: number) =>
  z
    .object({
      amount: z.string().refine((v) => (toPaisa(v) ?? 0) > 0, "Enter the amount received, in rupees").refine((v) => (toPaisa(v) ?? 0) <= balance, `More than the balance of ${npr(balance)}`),
      method: z.enum(PAYMENT_METHODS),
      receivedAt: z.string().min(1, "Pick the date").refine((d) => d <= todayIso(), "Can't be in the future"),
      reference: z.string().trim().max(100),
      note: z.string().trim().max(300),
    })
    .refine((v) => !NEEDS_REFERENCE.includes(v.method) || v.reference.length > 0, { path: ["reference"], message: "Add the cheque or transfer number" });

export function PaymentDialog({ invoice, onClose }: { invoice: PayableInvoice; onClose: () => void }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  // One key per dialog: a double click or a retry after a timeout can't record the payment twice.
  const [idempotencyKey] = useState(() => `pay-${crypto.randomUUID()}`);
  const schema = schemaFor(invoice.balance);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { amount: (invoice.balance / 100).toFixed(2), method: "CASH", receivedAt: todayIso(), reference: "", note: "" },
  });
  const method = useWatch({ control: form.control, name: "method" });
  const amount = toPaisa(useWatch({ control: form.control, name: "amount" }));
  const errors = form.formState.errors;

  const pay = useMutation({
    mutationFn: (v: z.infer<typeof schema>) =>
      financeApi.recordPayment(invoice.id, { amount: toPaisa(v.amount)!, method: v.method, receivedAt: v.receivedAt, reference: v.reference || null, note: v.note || null, idempotencyKey }),
    onSuccess: (p, v) => {
      toast.success(`${npr(toPaisa(v.amount)!)} received. Receipt ${p.receiptNumber}.`, {
        action: { label: "Download receipt", onClick: () => void financeApi.downloadReceipt(p.id, p.receiptNumber).catch((e: Error) => toast.error(e.message)) },
        duration: 10_000,
      });
      void qc.invalidateQueries({ queryKey: ["invoices", schoolId] });
      void qc.invalidateQueries({ queryKey: ["invoice", schoolId, invoice.id] });
      void qc.invalidateQueries({ queryKey: ["fee-dues", schoolId] });
      void qc.invalidateQueries({ queryKey: ["fee-collection", schoolId] });
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !pay.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>
            {invoice.student.name} · <span className="font-mono">{invoice.number}</span> · balance {npr(invoice.balance)}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => pay.mutate(v))} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Amount (Rs)" required error={errors.amount?.message} hint={amount !== undefined && amount > 0 && amount < invoice.balance ? `Leaves ${npr(invoice.balance - amount)} due` : undefined}>
              <Input inputMode="decimal" className="tabular-nums" autoFocus {...form.register("amount")} />
            </FormField>
            <FormField label="Method" required>
              <NativeSelect options={PAYMENT_METHODS.map((m) => ({ value: m, label: humanize(m) }))} {...form.register("method")} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Received on" required error={errors.receivedAt?.message}>
              <Input type="date" max={todayIso()} {...form.register("receivedAt")} />
            </FormField>
            <FormField label={method === "CHEQUE" ? "Cheque number" : "Reference"} required={NEEDS_REFERENCE.includes(method)} error={errors.reference?.message}>
              <Input placeholder={method === "BANK_TRANSFER" ? "Transaction ID" : method === "CASH" ? "Optional" : ""} {...form.register("reference")} />
            </FormField>
          </div>
          <FormField label="Note" error={errors.note?.message}>
            <Input placeholder="Optional" {...form.register("note")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pay.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={pay.isPending}>
              Record {amount && amount > 0 ? npr(amount) : "payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
