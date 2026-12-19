import { FormEvent, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../api";

export function ActivatePage() {
  const { token } = useParams();
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirm")) {
      setMessage("Passwords do not match.");
      return;
    }
    try {
      await api("/api/auth/activate", {
        method: "POST",
        body: JSON.stringify({ token, password: form.get("password") }),
      });
      window.location.href = "/login";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Activation failed.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form className="w-full rounded-3xl bg-white p-8" onSubmit={submit}>
        <h1 className="text-2xl font-semibold text-[#163C6D]">Create your password</h1>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <input name="password" type="password" required minLength={8} placeholder="Password" className="mt-4 w-full rounded-xl border px-3 py-2" />
        <input name="confirm" type="password" required minLength={8} placeholder="Confirm password" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-4 w-full rounded-full bg-[#163C6D] py-3 text-sm font-semibold text-white">Activate account</button>
      </form>
    </main>
  );
}
