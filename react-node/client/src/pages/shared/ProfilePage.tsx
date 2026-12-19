import { FormEvent, useState } from "react";
import { useSession } from "../../hooks/useSession";
import { api } from "../../api";
import { LoadingState } from "../../components/LoadingState";

export function ProfilePage() {
  const session = useSession();
  const [message, setMessage] = useState("");
  if (session.isLoading || !session.data) return <LoadingState />;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/profile", {
        method: "POST",
        body: JSON.stringify({ firstName: form.get("firstName"), lastName: form.get("lastName"), phone: form.get("phone") }),
      });
      setMessage("Profile updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed.");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/password/change", {
        method: "POST",
        body: JSON.stringify({ currentPassword: form.get("currentPassword"), password: form.get("password") }),
      });
      setMessage("Password changed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Password change failed.");
    }
  }

  const [firstName, ...rest] = session.data.name.split(" ");
  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <form className="rounded-3xl bg-white p-6" onSubmit={save}>
        <h1 className="text-3xl font-semibold text-[#163C6D]">Profile</h1>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <input name="firstName" defaultValue={firstName} className="mt-4 w-full rounded-xl border px-3 py-2" />
        <input name="lastName" defaultValue={rest.join(" ")} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="phone" defaultValue={session.data.phone || ""} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <p className="mt-3 text-sm text-[#475569]">{session.data.email}</p>
        <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save profile</button>
        <label className="mt-6 block text-sm">Profile image
          <input type="file" accept="image/*" className="mt-2 block" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const form = new FormData();
            form.set("file", file);
            try {
              await api("/api/auth/profile/image", { method: "POST", body: form });
              setMessage("Profile image updated.");
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Upload failed.");
            }
          }} />
        </label>
        <button type="button" className="mt-3 rounded-full border px-4 py-2 text-sm" onClick={async () => {
          await api("/api/auth/profile/image/remove", { method: "POST", body: "{}" });
          setMessage("Profile image removed.");
        }}>Remove image</button>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={changePassword}>
        <h2 className="text-xl font-semibold text-[#163C6D]">Change password</h2>
        <input name="currentPassword" type="password" required placeholder="Current password" className="mt-4 w-full rounded-xl border px-3 py-2" />
        <input name="password" type="password" required minLength={8} placeholder="New password" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Update password</button>
      </form>
    </section>
  );
}
