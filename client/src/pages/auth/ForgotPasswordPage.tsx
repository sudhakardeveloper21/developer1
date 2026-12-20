import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button, Field, Input } from "../../components/ui";

export function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "verify">("request");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const nextEmail = String(form.get("email") || "");
      const result = await api<{ message: string }>("/api/auth/password/forgot", {
        method: "POST",
        body: JSON.stringify({ email: nextEmail }),
      });
      setEmail(nextEmail);
      setMessage(result.message);
      setStep("verify");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/password/verify", { method: "POST", body: JSON.stringify({ code: form.get("code") }) });
      navigate("/reset-password");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Verification failed.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Forgot password">
      <form onSubmit={step === "request" ? requestCode : verify} className="space-y-4">
        {message ? <p className="text-sm text-[#475569]">{message}</p> : null}
        {step === "request" ? (
          <Field label="Email" required><Input name="email" type="email" required placeholder="Email" /></Field>
        ) : (
          <Field label="6-digit code" required><Input name="code" required placeholder="6-digit code" /></Field>
        )}
        <Button className="w-full" disabled={busy}>{step === "request" ? "Send code" : "Verify"}</Button>
        {step === "verify" ? (
          <button type="button" className="w-full text-sm text-[#163C6D]" onClick={async () => {
            try {
              const result = await api<{ message: string }>("/api/auth/password/resend", { method: "POST", body: JSON.stringify({ email }) });
              setMessage(result.message);
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Resend failed.");
            }
          }}>Resend code</button>
        ) : null}
      </form>
    </AuthLayout>
  );
}
