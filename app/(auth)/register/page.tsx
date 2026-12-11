"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { registerFormSchema } from "@/lib/schemas";
import { AlertBanner, Button, FormField, Input } from "@/components/ui";
import { AuthShell } from "@/components/auth/AuthShell";
import type { z } from "zod";

type RegisterValues = z.infer<typeof registerFormSchema>;

export default function RegisterPage() {
  const { status, register: signUp } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      await signUp(values.email, values.password);
      toast.success("Account created");
      router.replace("/dashboard");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not create account");
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Then create your school, or give this email to your school so they can add you"
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && <AlertBanner tone="danger">{serverError}</AlertBanner>}

        <FormField label="Email address" htmlFor="email" required error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@school.edu.np" {...form.register("email")} />
        </FormField>

        <FormField
          label="Password"
          htmlFor="password"
          required
          hint="Minimum 8 characters"
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            {...form.register("password")}
          />
        </FormField>

        <FormField
          label="Confirm password"
          htmlFor="confirmPassword"
          required
          error={form.formState.errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter password"
            {...form.register("confirmPassword")}
          />
        </FormField>

        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
