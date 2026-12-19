import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";

export function LoginPage() {
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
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
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form className="w-full rounded-3xl bg-white p-8" onSubmit={submit}>
        <h1 className="text-2xl font-semibold text-[#163C6D]">Sign in</h1>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        <input name="email" type="email" required placeholder="Email" className="mt-4 w-full rounded-xl border px-3 py-2" />
        <input name="password" type="password" required placeholder="Password" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <label className="mt-3 flex gap-2 text-sm"><input name="remember" type="checkbox" /> Remember me</label>
        <button className="mt-4 w-full rounded-full bg-[#163C6D] py-3 text-sm font-semibold text-white">Sign in</button>
        <p className="mt-4 text-sm"><Link to="/login/otp">Sign in with email code</Link></p>
        <p className="mt-2 text-sm"><Link to="/forgot-password">Forgot password</Link></p>
      </form>
    </main>
  );
}
