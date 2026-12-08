"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authApi } from "@/lib/api";
import { resetPasswordFormSchema } from "@/lib/schemas";
import { AlertBanner, Button, FormField, Input } from "@/components/ui";
import { AuthShell } from "@/components/auth/AuthShell";
import type { z } from "zod";

type Values = z.infer<typeof resetPasswordFormSchema>;

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    if (!token) {
      setServerError("Missing reset token. Open the link from your email.");
      return;
    }
    try {
      await authApi.resetPassword({ token, newPassword: values.newPassword });
      setDone(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not reset password");
    }
  };

  if (!token) {
    return (
      <AlertBanner tone="danger" title="Invalid link">
        This password reset link is missing a token.{" "}
        <Link href="/forgot-password" className="underline font-medium">
          Request a new one
        </Link>
        .
      </AlertBanner>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <AlertBanner tone="success" title="Password updated">
          All existing sessions have been signed out. You can now sign in with your new password.
        </AlertBanner>
        <Button asChild className="w-full">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {serverError && <AlertBanner tone="danger">{serverError}</AlertBanner>}

      <FormField
        label="New password"
        htmlFor="newPassword"
        required
        hint="Minimum 8 characters"
        error={form.formState.errors.newPassword?.message}
      >
        <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
      </FormField>

      <FormField
        label="Confirm new password"
        htmlFor="confirmPassword"
        required
        error={form.formState.errors.confirmPassword?.message}
      >
        <Input id="confirmPassword" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
      </FormField>

      <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
        Update password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Choose a new password" subtitle="At least 8 characters">
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
