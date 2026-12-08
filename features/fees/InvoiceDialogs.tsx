"use client";

import { humanize } from "@/lib/utils";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { financeApi } from "@/lib/api";
import { npr, toPaisa } from "@/lib/money";
import {
  ADJUSTMENT_KINDS,
  type AdjustmentKind,
  type InvoiceDetail,
} from "@/lib/types";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  NativeSelect,
} from "@/components/ui";

export function AdjustmentDialog({
  invoiceId,
  onClose,
  onSaved,
}: {
  invoiceId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<AdjustmentKind>("DISCOUNT");
  const [amountRs, setAmountRs] = useState("");
  const [reason, setReason] = useState("");

  const add = useMutation({
    mutationFn: () => {
      const amount = toPaisa(amountRs);
      if (!amount || amount === 0)
        throw new Error("Enter a non-zero amount in rupees.");
      return financeApi.addAdjustment(invoiceId, { kind, amount, reason });
    },
    onSuccess: () => {
      toast.success("Adjustment applied");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add ledger adjustment</DialogTitle>
          <DialogDescription>
            Discounts, scholarships, and waivers reduce the invoice; late fees
            increase it; corrections accept signed amounts.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Kind" required>
            <NativeSelect
              value={kind}
              onChange={(e) => setKind(e.target.value as AdjustmentKind)}
              options={ADJUSTMENT_KINDS.map((k) => ({
                value: k,
                label: humanize(k),
              }))}
            />
          </FormField>
          <FormField label="Amount (Rs)" required>
            <Input
              type="number"
              step="0.01"
              min={kind === "CORRECTION" ? undefined : "0.01"}
              value={amountRs}
              onChange={(e) => setAmountRs(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Reason" required>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Sibling discount / Late fee"
              required
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={add.isPending}>
              Apply adjustment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VoidDialog({
  invoiceId,
  onClose,
  onVoided,
}: {
  invoiceId: string;
  onClose: () => void;
  onVoided: () => void;
}) {
  const [reason, setReason] = useState("");
  const voidInv = useMutation({
    mutationFn: () => financeApi.voidInvoice(invoiceId, reason),
    onSuccess: () => {
      toast.success("Invoice voided");
      onVoided();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Void invoice</DialogTitle>
          <DialogDescription>
            Voided invoices keep their audit record and cannot be edited or
            paid.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            voidInv.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Reason" required>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Billed in error"
              required
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={voidInv.isPending}>
              Void invoice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RefundDialog({
  payment,
  onClose,
  onRefunded,
}: {
  payment: InvoiceDetail["payments"][number];
  onClose: () => void;
  onRefunded: () => void;
}) {
  const maxRefundable = payment.amount - payment.refunded;
  const [amountRs, setAmountRs] = useState((maxRefundable / 100).toFixed(2));
  const [reason, setReason] = useState("");

  const refund = useMutation({
    mutationFn: () => {
      const amount = toPaisa(amountRs);
      if (!amount || amount <= 0)
        throw new Error("Enter a valid refund amount.");
      return financeApi.refundPayment(payment.id, { amount, reason });
    },
    onSuccess: () => {
      toast.success("Refund recorded");
      onRefunded();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Refund payment · {payment.receiptNumber}</DialogTitle>
          <DialogDescription>
            Refundable balance: {npr(maxRefundable)}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refund.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Refund amount (Rs)" required>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              max={(maxRefundable / 100).toFixed(2)}
              value={amountRs}
              onChange={(e) => setAmountRs(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Reason" required>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Overpayment / Withdrawal"
              required
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={refund.isPending}>
              Issue refund
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
