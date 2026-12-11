"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authApi } from "@/lib/api";
import { forgotPasswordFormSchema } from "@/lib/schemas";
import { AlertBanner, Button, FormField, Input } from "@/components/ui";
import { AuthShell } from "@/components/auth/AuthShell";
import type { z } from "zod";

type Values = z.infer<typeof forgotPasswordFormSchema>;

export default function ForgotPasswordPage() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      const res = await authApi.requestPasswordReset(values);
      setSentMessage(res.message);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Request failed");
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link that works for 30 minutes"
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          ← Back to sign in
        </Link>
      }
    >
      {sentMessage ? (
        <div className="space-y-4">
          <AlertBanner tone="success" title="Check your inbox">
            {sentMessage}
          </AlertBanner>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Return to sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {serverError && <AlertBanner tone="danger">{serverError}</AlertBanner>}
          <FormField label="Email address" htmlFor="email" required error={form.formState.errors.email?.message}>
            <Input id="email" type="email" placeholder="you@school.edu.np" {...form.register("email")} />
          </FormField>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
