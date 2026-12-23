import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { Card, ErrorState, LoadingState, PageHeader } from "../../components/ui";
import { useSession } from "../../hooks/useSession";

export function AdminSecurityPage() {
  const session = useSession();
  const accounts = useQuery({
    queryKey: ["protected-accounts"],
    queryFn: () => api<{ rows: Array<{ id: string; email: string; firstName: string; lastName: string; mfaEnabled: boolean; accountStatus: string }> }>("/api/security/protected-accounts"),
    enabled: Boolean(session.data?.protectedAccount),
  });
  const audit = useQuery({
    queryKey: ["security-audit"],
    queryFn: () => api<{ rows: Array<{ id: string; event: string; outcome: string; createdAt: string }> }>("/api/security/audit"),
    enabled: Boolean(session.data?.protectedAccount),
  });
  if (!session.data?.protectedAccount) return <ErrorState message="Not found." />;
  if (accounts.isLoading || audit.isLoading) return <LoadingState />;
  if (accounts.error || audit.error) return <ErrorState message="Not found." />;
  return (
    <section className="space-y-6">
      <PageHeader title="Security" description="Protected administrator accounts and restricted security audit history." />
      <Card>
        <h2 className="text-sm font-semibold">Protected accounts</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {(accounts.data?.rows || []).map((row) => (
            <li key={row.id}>{row.firstName} {row.lastName} · {row.email} · {row.accountStatus} · MFA {row.mfaEnabled ? "on" : "off"}</li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Security audit</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {(audit.data?.rows || []).map((row) => (
            <li key={row.id}>{row.createdAt} · {row.event} · {row.outcome}</li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
