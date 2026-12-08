"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AlertBanner, Button } from "@/components/ui";
import { AuthShell } from "@/components/auth/AuthShell";

function VerifyEmailStatus() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const { status, reload } = useAuth();
  const [state, setState] = useState<{ status: "loading" | "ok" | "error"; message?: string }>({
    status: token ? "loading" : "error",
    message: token ? undefined : "This verification link is missing a token.",
  });

  // The token is single-use, so POST it exactly once per token (survives auth-status changes and StrictMode).
  const sent = useRef<string | null>(null);
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!token || sent.current === token) return;
    sent.current = token;
    authApi
      .verifyEmail({ token })
      .then(async (res) => {
        setState({ status: "ok", message: res.message });
        if (statusRef.current === "authenticated") await reload().catch(() => undefined);
      })
      .catch((err) => {
        setState({ status: "error", message: err instanceof Error ? err.message : "Invalid or expired verification link." });
      });
  }, [token, reload]);

  if (state.status === "loading") {
    return <p className="text-sm text-secondary">Confirming your email address…</p>;
  }

  return (
    <div className="space-y-4">
      <AlertBanner tone={state.status === "ok" ? "success" : "danger"} title={state.status === "ok" ? "Email verified" : "Verification failed"}>
        {state.message}
      </AlertBanner>
      <Button asChild className="w-full">
        <Link href={status === "authenticated" ? "/dashboard" : "/login"}>
          {status === "authenticated" ? "Continue to dashboard" : "Sign in"}
        </Link>
      </Button>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell title="Email verification" subtitle="Confirming this email address is yours">
      <Suspense fallback={<div className="text-sm text-muted-foreground">Checking verification link…</div>}>
        <VerifyEmailStatus />
      </Suspense>
    </AuthShell>
  );
}
