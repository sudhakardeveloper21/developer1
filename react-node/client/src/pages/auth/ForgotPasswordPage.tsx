import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";

export function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "verify">("request");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/password/verify", { method: "POST", body: JSON.stringify({ code: form.get("code") }) });
      navigate("/reset-password");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Verification failed.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form className="w-full rounded-3xl bg-white p-8" onSubmit={step === "request" ? requestCode : verify}>
        <h1 className="text-2xl font-semibold text-[#163C6D]">Forgot password</h1>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        {step === "request" ? (
          <input name="email" type="email" required placeholder="Email" className="mt-4 w-full rounded-xl border px-3 py-2" />
        ) : (
          <input name="code" required placeholder="6-digit code" className="mt-4 w-full rounded-xl border px-3 py-2" />
        )}
        <button className="mt-4 w-full rounded-full bg-[#163C6D] py-3 text-sm font-semibold text-white">{step === "request" ? "Send code" : "Verify"}</button>
        {step === "verify" ? (
          <button type="button" className="mt-3 w-full text-sm text-[#163C6D]" onClick={async () => {
            try {
              const result = await api<{ message: string }>("/api/auth/password/resend", { method: "POST", body: JSON.stringify({ email }) });
              setMessage(result.message);
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Resend failed.");
            }
          }}>Resend code</button>
        ) : null}
      </form>
    </main>
  );
}
