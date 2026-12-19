import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, ensureCsrf, resetCsrf } from "../../api";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button, Field, Input, PasswordInput } from "../../components/ui";

export function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      resetCsrf();
      await ensureCsrf(true);
      const result = await api<{ portal: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          remember: form.get("remember") === "on",
        }),
      });
      window.location.href = result.portal;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Sign in">
      <form onSubmit={submit} className="space-y-4">
        {error ? <p className="text-sm text-[#DC2626]">{error}</p> : null}
        <Field label="Email" required><Input name="email" type="email" required placeholder="Email" autoComplete="username" /></Field>
        <Field label="Password" required><PasswordInput name="password" required placeholder="Password" autoComplete="current-password" /></Field>
        <label className="flex gap-2 text-sm text-[#475569]"><input name="remember" type="checkbox" /> Remember me</label>
        <Button className="w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</Button>
        <p className="text-sm"><Link className="text-[#163C6D]" to="/login/otp">Sign in with email code</Link></p>
        <p className="text-sm"><Link className="text-[#163C6D]" to="/forgot-password">Forgot password</Link></p>
      </form>
    </AuthLayout>
  );
}
