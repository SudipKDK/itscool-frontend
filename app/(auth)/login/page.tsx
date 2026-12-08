"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { loginFormSchema } from "@/lib/schemas";
import { getInitials, roleLabel } from "@/lib/utils";
import { AlertBanner, Badge, Button, FormField, Input } from "@/components/ui";
import { AuthShell } from "@/components/auth/AuthShell";
import type { z } from "zod";

type LoginValues = z.infer<typeof loginFormSchema>;

export default function LoginPage() {
  const { status, login, schools, selectSchool } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  // Already signed in (or signed in with a single school): straight to the dashboard.
  const chooseSchool = signedIn && schools.length > 1;
  useEffect(() => {
    if (status === "authenticated" && !chooseSchool) router.replace("/dashboard");
  }, [status, chooseSchool, router]);

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      setSignedIn(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not sign in");
    }
  };

  if (chooseSchool) {
    return (
      <AuthShell title="Choose a school" subtitle="You belong to more than one school. You can switch any time from the top bar.">
        <ul className="space-y-2">
          {schools.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  selectSchool(s.id);
                  router.replace("/dashboard");
                }}
                className="flex w-full items-center gap-3 rounded-md border border-border bg-surface px-3 py-3 text-left shadow-2xs transition-colors duration-150 hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-xs font-medium text-primary" aria-hidden>
                  {getInitials(s.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{s.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{s.roles.map(roleLabel).join(", ")}</span>
                </span>
                {s.suspended && <Badge variant="danger">Suspended</Badge>}
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Your school's registers, marks and fees"
      footer={
        <>
          New to itscool?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && <AlertBanner tone="danger">{serverError}</AlertBanner>}

        <FormField label="Email address" htmlFor="email" required error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@school.edu.np" autoFocus {...form.register("email")} />
        </FormField>

        <FormField label="Password" htmlFor="password" required error={form.formState.errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
        </FormField>

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting || signedIn}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
