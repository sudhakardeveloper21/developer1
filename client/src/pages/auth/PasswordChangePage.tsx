import { FormEvent, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button, Field, PasswordInput } from "../../components/ui";
import { PASSWORD_HINT, passwordRequirementError } from "../../utils/password";

export function PasswordChangePage() {
  const { token } = useParams();
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ status: string }>(`/api/auth/password/change-link/${token}`).then((result) => setStatus(result.status)).catch(() => setStatus("invalid"));
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    const requirement = passwordRequirementError(password);
    if (requirement) {
      setMessage(requirement);
      return;
    }
    if (password !== form.get("confirm")) {
      setMessage("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/password/change-link", { method: "POST", body: JSON.stringify({ token, password: form.get("password") }) });
      window.location.href = "/login";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Password change failed.");
      setBusy(false);
    }
  }

  if (status === "loading") return <AuthLayout title="Checking link"><p className="text-sm text-[#64748B]">Validating your password-change link.</p></AuthLayout>;
  if (status !== "valid") {
    return (
      <AuthLayout title="Link unavailable">
        <p className="text-sm text-[#475569]">{status === "expired" ? "This password-change link has expired." : status === "used" ? "This password-change link has already been used." : "This password-change link is invalid."}</p>
        <a className="mt-4 inline-block text-sm font-medium text-[#163C6D]" href="/login">Return to sign in and request a new link from account settings.</a>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        {message ? <p className="text-sm text-[#DC2626]">{message}</p> : null}
        <Field label="New password" required hint={PASSWORD_HINT}><PasswordInput name="password" required placeholder="New password" /></Field>
        <Field label="Confirm new password" required><PasswordInput name="confirm" required placeholder="Confirm new password" /></Field>
        <Button className="w-full" disabled={busy}>{busy ? "Saving..." : "Change Password"}</Button>
      </form>
    </AuthLayout>
  );
}
