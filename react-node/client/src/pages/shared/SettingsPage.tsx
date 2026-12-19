import { Link } from "react-router-dom";
import { useSession } from "../../hooks/useSession";
import { LoadingState } from "../../components/LoadingState";

export function SettingsPage({ title, description }: { title: string; description: string }) {
  const session = useSession();
  if (session.isLoading || !session.data) return <LoadingState />;
  return (
    <section className="rounded-3xl bg-white p-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">{title}</h1>
      <p className="mt-3 text-sm text-[#475569]">{description}</p>
      <dl className="mt-6 grid gap-3 text-sm">
        <div><dt className="text-xs uppercase text-[#475569]">Signed in as</dt><dd>{session.data.email}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Role</dt><dd>{session.data.role.replace(/_/g, " ")}</dd></div>
        <div><dt className="text-xs uppercase text-[#475569]">Workspace</dt><dd>{session.data.portal}</dd></div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" to={`${session.data.portal}/profile`}>Update profile and password</Link>
        <Link className="rounded-full border px-4 py-2 text-sm" to={`${session.data.portal}/notifications`}>Open notifications</Link>
      </div>
    </section>
  );
}
