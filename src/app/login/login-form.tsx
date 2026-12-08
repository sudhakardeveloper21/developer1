"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";

export function LoginForm({ errorCode }: { errorCode?: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const banner =
    errorCode === "configuration"
      ? "Sign-in is not configured on this environment yet. The storefront remains available; contact your administrator to set Supabase keys in Vercel."
      : errorCode === "auth"
        ? "We could not verify your session. Please sign in again."
        : null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);
    if (error) {
      toast({ title: "Sign-in failed", description: error.message });
      return;
    }
    toast({
      title: "Check your email",
      description: "We sent you a magic link to sign in.",
    });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-wider text-brand-navy/70">
            Content Club
          </p>
          <CardTitle>Sign in</CardTitle>
          <p className="text-sm text-brand-dark/70">
            Staff and clients use email magic link / OTP.
          </p>
        </CardHeader>
        <CardContent>
          {banner ? (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {banner}
            </p>
          ) : null}
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              type="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Sending…" : "Continue with email"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm">
            <Link href="/" className="text-brand-navy underline">
              Back to storefront
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}