"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function UpdatePasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/update-password", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(body.error ?? "Could not save password. Open the email link again.");
      return;
    }
    setDone(true);
    const redirect = await fetch("/api/auth/session-redirect?redirect=0", {
      credentials: "same-origin",
    });
    const data = (await redirect.json()) as { path?: string };
    if (data.path) window.location.assign(data.path);
    else window.location.assign("/login");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-cream px-4">
      <div className="w-full max-w-sm rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
        {done ? (
          <div className="flex flex-col items-center py-4 text-center">
            <p className="font-medium text-brand-navy">Password saved</p>
            <p className="mt-2 text-sm text-brand-dark/70">Redirecting to your dashboard…</p>
            <Loader2 className="mt-4 h-6 w-6 animate-spin text-brand-navy" />
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold text-brand-navy">Set your password</h1>
            <p className="mt-2 text-sm text-brand-dark/70">
              You can still sign in with a verification code anytime.
            </p>
            <form onSubmit={onSubmit} className="mt-6 space-y-3">
              <Input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="New password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
              <Input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Confirm password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-11"
              />
              {error ? (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save password and continue"
                )}
              </Button>
            </form>
          </>
        )}
        <Link href="/login" className="mt-4 block text-center text-sm text-brand-navy underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}