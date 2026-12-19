import { FormEvent, useState } from "react";
import { useParams } from "react-router-dom";
import { api, ensureCsrf, resetCsrf } from "../../api";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button, Field, PasswordInput } from "../../components/ui";

export function ActivatePage() {
  const { token } = useParams();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirm")) {
      setMessage("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      resetCsrf();
      await ensureCsrf(true);
      await api("/api/auth/activate", {
        method: "POST",
        body: JSON.stringify({ token, password: form.get("password") }),
      });
      window.location.href = "/login";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Activation failed.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Create your password">
      <form onSubmit={submit} className="space-y-4">
        {message ? <p className="text-sm text-[#DC2626]">{message}</p> : null}
        {!token ? <p className="text-sm text-[#DC2626]">This activation link is invalid or expired.</p> : null}
        <Field label="Password" required><PasswordInput name="password" required minLength={8} placeholder="Password" /></Field>
        <Field label="Confirm password" required><PasswordInput name="confirm" required minLength={8} placeholder="Confirm password" /></Field>
        <Button className="w-full" disabled={busy || !token}>{busy ? "Activating..." : "Activate account"}</Button>
      </form>
    </AuthLayout>
  );
}
