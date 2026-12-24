import { FormEvent, useState } from "react";
import { api } from "../../api";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button, Field, Input } from "../../components/ui";

export function MfaSetupPage() {
  const [secret, setSecret] = useState("");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function start() {
    try {
      const result = await api<{ secret: string; otpauthUrl: string }>("/api/auth/mfa/setup", { method: "POST", body: "{}" });
      setSecret(result.secret);
      setOtpauthUrl(result.otpauthUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed.");
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ portal: string; recoveryCodes: string[] }>("/api/auth/mfa/confirm", {
        method: "POST",
        body: JSON.stringify({ code: form.get("code") }),
      });
      setRecoveryCodes(result.recoveryCodes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    }
  }

  return (
    <AuthLayout title="Set up authenticator">
      <div className="space-y-4">
        {error ? <p className="text-sm text-[#DC2626]">{error}</p> : null}
        {!secret ? <Button onClick={() => void start()}>Create authenticator secret</Button> : null}
        {secret ? (
          <>
            <p className="text-sm text-[#475569]">Add this account to your authenticator app, then enter the 6-digit code.</p>
            <p className="break-all text-sm font-medium">{secret}</p>
            <p className="break-all text-xs text-[#64748B]">{otpauthUrl}</p>
            <form onSubmit={confirm} className="space-y-4">
              <Field label="Authenticator code" required><Input name="code" required placeholder="123456" autoComplete="one-time-code" /></Field>
              <Button className="w-full">Confirm authenticator</Button>
            </form>
          </>
        ) : null}
        {recoveryCodes.length ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">Save these recovery codes. Each code works once.</p>
            <ul className="text-sm">{recoveryCodes.map((code) => <li key={code}>{code}</li>)}</ul>
            <Button className="w-full" onClick={async () => {
              const me = await api<{ portal: string }>("/api/auth/me");
              window.location.href = me.portal;
            }}>Continue to workspace</Button>
          </div>
        ) : null}
      </div>
    </AuthLayout>
  );
}

export function MfaVerifyPage() {
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ portal: string }>("/api/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code: form.get("code") }),
      });
      window.location.href = result.portal;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    }
  }
  return (
    <AuthLayout title="Authenticator check">
      <form onSubmit={submit} className="space-y-4">
        {error ? <p className="text-sm text-[#DC2626]">{error}</p> : null}
        <Field label="Authenticator or recovery code" required><Input name="code" required placeholder="Code" autoComplete="one-time-code" /></Field>
        <Button className="w-full">Verify</Button>
      </form>
    </AuthLayout>
  );
}
