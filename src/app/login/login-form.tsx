"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OtpInput } from "@/components/auth/otp-input";
import { EMAIL_OTP_LENGTH, OTP_RESEND_SECONDS } from "@/lib/auth/otp";
import { messageForOtpSendError, messageForOtpVerifyError } from "@/lib/auth/otp-errors";
import {
  messageForPasswordResetError,
  messageForPasswordSignInError,
} from "@/lib/auth/password-errors";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type SignInMethod = "otp" | "password";
type OtpStep = "email" | "otp" | "success";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(1, local.length - 2))}@${domain}`;
}

export function LoginForm({ errorCode, nextPath }: { errorCode?: string; nextPath?: string }) {
  const [signInMethod, setSignInMethod] = useState<SignInMethod>("otp");
  const [forgotPassword, setForgotPassword] = useState(false);
  const [otpStep, setOtpStep] = useState<OtpStep>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  const banner =
    errorCode === "configuration"
      ? "Sign-in is not configured on this environment yet. The storefront remains available; contact your administrator to set Supabase keys in Vercel."
      : errorCode === "auth" || errorCode === "session_invalid"
        ? "We could not verify your session. Please sign in again."
        : errorCode === "profile_missing"
          ? "Your account is signed in but has no staff or client profile yet. Demo client: run supabase/sql/DEMO_PORTAL_FIX.sql in Supabase SQL Editor, then sign out and sign in again."
          : errorCode === "profile_inactive"
          ? "Your account is inactive. Contact an administrator."
          : errorCode === "profile_access"
            ? "We could not read your profile (database permissions). Run SUPABASE_FIX_USERS_RLS.sql in the Supabase SQL Editor, or contact Urban Nexus support."
            : errorCode === "session_invalid"
              ? "Your sign-in session could not be verified. Complete OTP verification again."
              : null;

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  const completeLoginRedirect = useCallback(async () => {
    try {
      await fetch("/api/auth/ensure-demo-profile", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      /* optional bootstrap */
    }

    const params = new URLSearchParams();
    if (nextPath?.startsWith("/")) params.set("next", nextPath);

    // Full navigation so HttpOnly auth cookies from server sign-in reach the app.
    const q = params.toString();
    window.location.assign(q ? `/api/auth/session-redirect?${q}` : "/api/auth/session-redirect");
  }, [nextPath]);

  function validateEmail(): string | null {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setInlineError("Enter a valid email address.");
      return null;
    }
    return trimmed;
  }

  async function sendOtp() {
    setInlineError(null);
    const trimmed = validateEmail();
    if (!trimmed) return;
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
    setOtpStep("otp");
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
    const res = await fetch("/api/auth/verify-otp", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token: otp }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setVerifyLoading(false);
    if (!res.ok) {
      setInlineError(messageForOtpVerifyError(body.error ?? "Verification failed"));
      return;
    }
    setOtpStep("success");
    await completeLoginRedirect();
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setInlineError(null);
    const trimmed = validateEmail();
    if (!trimmed) return;
    if (!password) {
      setInlineError("Enter your password.");
      return;
    }
    setPasswordLoading(true);
    const res = await fetch("/api/auth/sign-in", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: trimmed, password }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setPasswordLoading(false);
    if (!res.ok) {
      setInlineError(messageForPasswordSignInError(body.error ?? "Sign-in failed"));
      return;
    }
    setEmail(trimmed);
    setOtpStep("success");
    await completeLoginRedirect();
  }

  async function sendPasswordReset(e: React.FormEvent) {
    e.preventDefault();
    setInlineError(null);
    const trimmed = validateEmail();
    if (!trimmed) return;
    setSendLoading(true);
    const supabase = createClient();
    const next = encodeURIComponent("/auth/update-password");
    const redirectTo = `${window.location.origin}/auth/callback?next=${next}`;
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, { redirectTo });
    setSendLoading(false);
    if (error) {
      setInlineError(messageForPasswordResetError(error.message));
      return;
    }
    toast({
      title: "Check your email",
      description: "We sent password reset instructions if this address is registered.",
    });
    setForgotPassword(false);
  }

  function switchMethod(method: SignInMethod) {
    setSignInMethod(method);
    setForgotPassword(false);
    setInlineError(null);
    setOtpStep("email");
    setOtp("");
  }

  const showMethodTabs = signInMethod === "otp" ? otpStep === "email" : !forgotPassword;
  const showOtpFlow = signInMethod === "otp";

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
            Sign in with a one-time verification code or your password.
          </p>
        </div>

        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm md:p-8">
          {banner ? (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {banner}
            </p>
          ) : null}

          {showMethodTabs ? (
            <div className="mb-6 flex rounded-lg bg-brand-cream p-1">
              <button
                type="button"
                className={cn(
                  "flex-1 rounded-md py-2 text-sm font-medium transition-colors",
                  signInMethod === "otp"
                    ? "bg-white text-brand-navy shadow-sm"
                    : "text-brand-dark/70 hover:text-brand-navy",
                )}
                onClick={() => switchMethod("otp")}
              >
                Verification code
              </button>
              <button
                type="button"
                className={cn(
                  "flex-1 rounded-md py-2 text-sm font-medium transition-colors",
                  signInMethod === "password"
                    ? "bg-white text-brand-navy shadow-sm"
                    : "text-brand-dark/70 hover:text-brand-navy",
                )}
                onClick={() => switchMethod("password")}
              >
                Password
              </button>
            </div>
          ) : null}

          {inlineError ? (
            <p
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
              role="alert"
            >
              {inlineError}
            </p>
          ) : null}

          {showOtpFlow && otpStep === "email" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendOtp();
              }}
              className="space-y-4"
            >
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

          {showOtpFlow && otpStep === "otp" && (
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
                  onClick={() => void sendOtp()}
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                </Button>
                <button
                  type="button"
                  className="text-brand-navy underline-offset-2 hover:underline"
                  onClick={() => {
                    setOtpStep("email");
                    setOtp("");
                    setInlineError(null);
                  }}
                >
                  Use a different email
                </button>
              </div>
            </div>
          )}

          {signInMethod === "password" && !forgotPassword && (
            <form onSubmit={signInWithPassword} className="space-y-4">
              <label className="block text-sm font-medium text-brand-navy" htmlFor="login-email-pw">
                Email
              </label>
              <Input
                id="login-email-pw"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
              />
              <label className="block text-sm font-medium text-brand-navy" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-brand-dark/55 hover:text-brand-navy"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button type="submit" className="h-11 w-full" disabled={passwordLoading}>
                {passwordLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in…
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
              <button
                type="button"
                className="w-full text-center text-sm text-brand-navy underline-offset-2 hover:underline"
                onClick={() => {
                  setForgotPassword(true);
                  setInlineError(null);
                }}
              >
                Forgot password?
              </button>
            </form>
          )}

          {signInMethod === "password" && forgotPassword && (
            <form onSubmit={sendPasswordReset} className="space-y-4">
              <p className="text-sm text-brand-dark/75">
                We will email a secure link to set a new password. You can still use a verification code to sign in.
              </p>
              <Input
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
                    Sending…
                  </>
                ) : (
                  "Send reset link"
                )}
              </Button>
              <button
                type="button"
                className="w-full text-center text-sm text-brand-navy underline-offset-2 hover:underline"
                onClick={() => {
                  setForgotPassword(false);
                  setInlineError(null);
                }}
              >
                Back to password sign in
              </button>
            </form>
          )}

          {otpStep === "success" && (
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
              Registered accounts only. Never share your code or password.
            </span>
            {(errorCode === "profile_missing" || errorCode === "profile_inactive") && (
              <Link href="/api/auth/logout" className="text-sm text-brand-navy underline">
                Sign out
              </Link>
            )}
            <Link href="/" className="text-sm text-brand-navy underline">
              Back to storefront
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}