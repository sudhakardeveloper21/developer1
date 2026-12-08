"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OtpInput } from "@/components/auth/otp-input";
import { EMAIL_OTP_LENGTH, OTP_RESEND_SECONDS } from "@/lib/auth/otp";
import { messageForOtpSendError, messageForOtpVerifyError } from "@/lib/auth/otp-errors";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Step = "email" | "otp" | "success";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(1, local.length - 2))}@${domain}`;
}

export function LoginForm({ errorCode, nextPath }: { errorCode?: string; nextPath?: string }) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  const banner =
    errorCode === "configuration"
      ? "Sign-in is not configured on this environment yet. The storefront remains available; contact your administrator to set Supabase keys in Vercel."
      : errorCode === "auth" || errorCode === "session_invalid"
        ? "We could not verify your session. Please sign in again."
        : errorCode === "profile_missing"
          ? "Your account is signed in but has no staff or client profile yet. Ask an administrator to complete your setup, or sign out and try another email."
          : errorCode === "profile_inactive"
            ? "Your account is inactive. Contact an administrator."
            : null;

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  const completeLoginRedirect = useCallback(async () => {
    const q = nextPath?.startsWith("/") ? `?next=${encodeURIComponent(nextPath)}` : "";
    const res = await fetch(`/api/auth/session-redirect${q}`);
    const data = (await res.json()) as { path?: string; error?: string };
    if (!res.ok || !data.path) {
      setInlineError(
        data.error === "missing_profile"
          ? "Your profile is not ready yet. Contact Urban Nexus support."
          : "Signed in, but we could not open your dashboard. Try again.",
      );
      setStep("otp");
      return;
    }
    setStep("success");
    window.location.assign(data.path);
  }, [nextPath]);

  async function sendOtp() {
    setInlineError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setInlineError("Enter a valid email address.");
      return;
    }
    setSendLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: { shouldCreateUser: false },
    });
    setSendLoading(false);
    if (error) {
      setInlineError(messageForOtpSendError(error.message));
      return;
    }
    setEmail(trimmed);
    setOtp("");
    setStep("otp");
    setResendIn(OTP_RESEND_SECONDS);
    toast({
      title: "Check your inbox",
      description: `We sent a ${EMAIL_OTP_LENGTH}-digit code to ${maskEmail(trimmed)}.`,
    });
  }

  async function verifyOtp() {
    setInlineError(null);
    if (otp.length !== EMAIL_OTP_LENGTH) {
      setInlineError(`Enter the ${EMAIL_OTP_LENGTH}-digit code from your email.`);
      return;
    }
    setVerifyLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: "email",
    });
    setVerifyLoading(false);
    if (error) {
      setInlineError(messageForOtpVerifyError(error.message));
      return;
    }
    await completeLoginRedirect();
  }

  async function resendOtp() {
    if (resendIn > 0) return;
    await sendOtp();
  }

  function onEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendOtp();
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream font-[family-name:var(--font-poppins)]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-navy text-lg font-bold text-white shadow-lg">
            CC
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-navy/70">
            Content Club by Urban Nexus
          </p>
          <h1 className="mt-2 text-2xl font-bold text-brand-navy">Welcome back</h1>
          <p className="mt-2 text-sm text-brand-dark/70">
            Sign in with your registered email and a one-time verification code. No password required.
          </p>
        </div>

        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm md:p-8">
          {banner ? (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {banner}
            </p>
          ) : null}

          {inlineError ? (
            <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
              {inlineError}
            </p>
          ) : null}

          {step === "email" && (
            <form onSubmit={onEmailSubmit} className="space-y-4">
              <label className="block text-sm font-medium text-brand-navy" htmlFor="login-email">
                Work or client email
              </label>
              <Input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
              />
              <Button type="submit" className="h-11 w-full" disabled={sendLoading}>
                {sendLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending code…
                  </>
                ) : (
                  "Send verification code"
                )}
              </Button>
            </form>
          )}

          {step === "otp" && (
            <div className="space-y-5">
              <p className="text-center text-sm text-brand-dark/75">
                Enter the code sent to{" "}
                <span className="font-medium text-brand-navy">{maskEmail(email)}</span>
              </p>
              <OtpInput
                length={EMAIL_OTP_LENGTH}
                value={otp}
                onChange={setOtp}
                disabled={verifyLoading}
              />
              <Button
                type="button"
                className="h-11 w-full"
                disabled={verifyLoading || otp.length !== EMAIL_OTP_LENGTH}
                onClick={() => void verifyOtp()}
              >
                {verifyLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying…
                  </>
                ) : (
                  "Verify and sign in"
                )}
              </Button>
              <div className="flex flex-col items-center gap-2 text-sm">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={resendIn > 0 || sendLoading}
                  onClick={() => void resendOtp()}
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                </Button>
                <button
                  type="button"
                  className="text-brand-navy underline-offset-2 hover:underline"
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setInlineError(null);
                  }}
                >
                  Use a different email
                </button>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <ShieldCheck className="h-10 w-10 text-brand-navy" />
              <p className="font-medium text-brand-navy">You&apos;re signed in</p>
              <p className="text-sm text-brand-dark/70">Opening your dashboard…</p>
              <Loader2 className="h-5 w-5 animate-spin text-brand-navy" />
            </div>
          )}

          <p className="mt-6 flex flex-col gap-2 border-t border-brand-border pt-4 text-center text-xs text-brand-dark/55">
            <span className="flex items-center justify-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Codes expire per your organization security policy. Never share your code.
            </span>
            {(errorCode === "profile_missing" || errorCode === "profile_inactive") && (
              <Link href="/api/auth/logout" className="text-sm text-brand-navy underline">
                Sign out
              </Link>
            )}
            <Link href="/" className={cn("text-sm text-brand-navy underline")}>
              Back to storefront
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}