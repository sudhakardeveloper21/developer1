import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, download } from "../../api";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

export function ClientDeliverablesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reviseId, setReviseId] = useState("");
  const query = useQuery({ queryKey: ["client-deliverables"], queryFn: () => api<{ rows: any[] }>("/api/client/deliverables") });
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = query.data?.rows || [];

  async function revise(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/client/deliverables/${reviseId}/revision`, { method: "POST", body: JSON.stringify({ feedback: form.get("feedback") }) });
    toast("Revision requested.");
    setReviseId("");
    await queryClient.invalidateQueries({ queryKey: ["client-deliverables"] });
  }

  return (
    <section>
      <PageHeader title="Deliverables" description="Preview, download, approve or request revisions on released files." />
      {rows.length === 0 ? <EmptyState title="No deliverables" message="Released files will appear here." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((row) => (
            <Card key={row.publicId}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{row.title}</p>
                  <p className="text-xs text-[#64748B]">{row.originalFilename || row.publicId}</p>
                </div>
                <StatusBadge value={row.releaseStatus || row.status} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => download(`/api/client/deliverables/${row.publicId}/download`, row.originalFilename || row.publicId)}>Download</Button>
                <Button variant="secondary" onClick={() => setReviseId(row.publicId)}>Request revision</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <FormModal open={Boolean(reviseId)} title="Request revision" onClose={() => setReviseId("")} onSubmit={revise} submitLabel="Send feedback">
        <Textarea name="feedback" required placeholder="Revision feedback" />
      </FormModal>
    </section>
  );
}
