import { Link } from "react-router-dom";
import { useSession } from "../../hooks/useSession";
import { Card, LoadingState, PageHeader } from "../../components/ui";
import { displayRole } from "../../utils/role";

export function SettingsPage({ title, description }: { title: string; description: string }) {
  const session = useSession();
  if (session.isLoading || !session.data) return <LoadingState />;
  return (
    <section className="space-y-6">
      <PageHeader title={title} description={description} />
      <Card>
        <h2 className="text-sm font-semibold">Account information</h2>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="text-xs uppercase text-[#64748B]">Signed in as</dt><dd>{session.data.email}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">Role</dt><dd>{displayRole(session.data.role)}</dd></div>
          <div><dt className="text-xs uppercase text-[#64748B]">Workspace</dt><dd>{session.data.portal}</dd></div>
        </dl>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Security</h2>
        <p className="mt-2 text-sm text-[#64748B]">Update personal details or request a secure password-change link.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="rounded-lg bg-[#163C6D] px-4 py-2 text-sm text-white" to={`${session.data.portal}/profile`}>Open profile and security</Link>
          <Link className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm" to={`${session.data.portal}/notifications`}>Notification preferences</Link>
        </div>
      </Card>
    </section>
  );
}
