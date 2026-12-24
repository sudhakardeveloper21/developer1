import { FormEvent, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api, apiUpload } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";
import { useSession } from "../../hooks/useSession";
import { useLookup } from "../../hooks/useLookup";
import { Button, Card, CurrencyInput, DataTable, EmptyState, ErrorState, Field, FileUploader, Input, LoadingState, MetricCard, MultiFileUploader, PageHeader, SearchSelect, Select, StatusBadge, Textarea } from "../../components/ui";
import { ActivityTimeline } from "../../components/ActivityTimeline";
import { ClientLogo, EmployeeAvatar } from "../../components/identity";
import { FormModal } from "../../components/FormModal";
import { WorkflowTracker } from "../../components/WorkflowTracker";
import { formatINR } from "../../lib/format";
import { useToast } from "../../components/Toast";

function Message({ text }: { text: string }) {
  return text ? <p className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-sm">{text}</p> : null;
}

function administratorRoleLabel(value: unknown) {
  const role = String(value || "").replace(/_/g, " ").trim();
  if (!role || role.toLowerCase() === "super admin") return "Admin";
  return role;
}

export function AdminLeadsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/leads", { method: "POST", body: JSON.stringify({ name: form.get("name"), email: form.get("email"), phone: form.get("phone"), company: form.get("company"), notes: form.get("notes") }) });
    toast("Lead created.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Leads" description="Capture and qualify incoming business." actions={<Button onClick={() => setOpen(true)}>Add Lead</Button>} />
      <FormModal open={open} title="Add lead" description="Create a lead in your organization." onClose={() => setOpen(false)} onSubmit={create} submitLabel="Save lead">
        <Field label="Name" required><Input name="name" required placeholder="Name" /></Field>
        <Field label="Email"><Input name="email" type="email" placeholder="Email" /></Field>
        <Field label="Phone"><Input name="phone" placeholder="Phone" /></Field>
        <Field label="Company"><Input name="company" placeholder="Company" /></Field>
        <Field label="Notes"><Textarea name="notes" placeholder="Notes" /></Field>
      </FormModal>
      <ResourceListPage nested title="Lead records" endpoint="/api/admin/leads" detailBase={`${workspaceBase()}/leads`} columns={[{ key: "publicId", label: "Lead" }, { key: "name", label: "Name" }, { key: "company", label: "Company" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminLeadDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["lead", id], queryFn: () => api<{ row: any }>(`/api/admin/leads/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/leads/${id}`, { method: "POST", body: JSON.stringify({ name: form.get("name"), status: form.get("status"), notes: form.get("notes") }) });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["lead", id] });
  }
  return (
    <Card>
      <PageHeader title={row.name} description={`${row.publicId} · ${row.email || "No email"} · ${row.company || "No company"}`} actions={<Button onClick={() => setOpen(true)}>Edit lead</Button>} />
      <StatusBadge value={row.status} />
      <p className="mt-3 text-sm text-[#475569]">{row.notes || "No notes."}</p>
      <FormModal open={open} title="Edit lead" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save lead">
        <Field label="Name"><Input name="name" defaultValue={row.name} /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={row.status}>
            {["new", "contacted", "qualified", "converted", "lost"].map((status) => <option key={status}>{status}</option>)}
          </Select>
        </Field>
        <Field label="Notes"><Textarea name="notes" defaultValue={row.notes} /></Field>
      </FormModal>
    </Card>
  );
}

export function AdminClientsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/clients", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), companyName: form.get("companyName"), phone: form.get("phone") }) });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/clients"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Clients" description="Manage client accounts in your organization." actions={<Button onClick={() => setOpen(true)}>Add Client</Button>} />
      <FormModal open={open} title="Add client" description="An activation email is sent when SMTP is configured." onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create client">
        <Field label="Full name" required><Input name="fullName" required placeholder="Full name" /></Field>
        <Field label="Email" required><Input name="email" type="email" required placeholder="Email" /></Field>
        <Field label="Business name" required><Input name="companyName" required placeholder="Business name" /></Field>
        <Field label="Phone"><Input name="phone" placeholder="Phone" /></Field>
      </FormModal>
      <AdminClientRecords />
    </section>
  );
}

function AdminClientRecords() {
  const query = useQuery({ queryKey: ["/api/admin/clients"], queryFn: () => api<{ rows: any[] }>("/api/admin/clients") });
  const [q, setQ] = useState("");
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  const rows = (query.data?.rows || []).filter((row) => `${row.publicId} ${row.companyName} ${row.user?.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section>
      <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search" />
      {rows.length === 0 ? <div className="mt-4"><EmptyState title="No clients found" message="No matching records in your organization." /></div> : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => {
            const deleted = row.accountStatus === "deleted" || row.user?.deletedAt;
            const name = deleted ? "Deleted" : row.companyName;
            return (
              <li key={row.publicId}>
                <div className="flex items-center gap-3 rounded-xl border border-[#E1DFE2] bg-white p-4">
                  <Link to={`${workspaceBase()}/clients/${row.publicId}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <ClientLogo name={name} src={!deleted && row.companyLogo ? `/api/files/logo/${row.id}` : ""} />
                    <EmployeeAvatar name={deleted ? "Deleted" : `${row.user?.firstName || ""} ${row.user?.lastName || ""}`.trim() || name} src={!deleted && row.user?.profileImage ? `/api/files/profile/${row.user.id}` : ""} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{name}</p>
                      <p className="text-sm text-[#5B6778]">{row.publicId} · {deleted ? "Deleted" : row.user?.email}</p>
                    </div>
                  </Link>
                  {deleted ? <AdminClientRemoveButton id={row.publicId} /> : <StatusBadge value={row.user?.accountStatus || row.accountStatus} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AdminClientDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("profile");
  const query = useQuery({ queryKey: ["client", id], queryFn: () => api<{ row: any }>(`/api/admin/clients/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const deleted = row.accountStatus === "deleted" || Boolean(row.user?.deletedAt);
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/clients/${id}`, { method: "POST", body: JSON.stringify({ companyName: form.get("companyName"), industry: form.get("industry"), city: form.get("city"), gstNumber: form.get("gstNumber"), notes: form.get("notes") }) });
    setMessage("Client updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["client", id] });
  }
  async function setActive(active: boolean) {
    await api(`/api/admin/users/${row.userId}/status`, { method: "POST", body: JSON.stringify({ active }) });
    setMessage(active ? "Account activated." : "Account deactivated.");
  }
  async function resend() {
    const result = await api<any>(`/api/admin/users/${row.userId}/resend-invite`, { method: "POST", body: "{}" });
    setMessage(result.activationPath ? `Activation path: ${result.activationPath}` : "Invitation resent.");
  }
  return (
    <section className="space-y-6">
      <PageHeader title={deleted ? "Deleted" : row.companyName} description={`${row.publicId} · ${deleted ? "Deleted" : row.user?.email}`} />
      <div className="flex flex-wrap gap-2">
        {["profile", "subscriptions", "orders", "payments", "contracts"].map((item) => (
          <button key={item} type="button" className={`rounded-lg px-3 py-1.5 text-sm ${tab === item ? "bg-[#163C6D] text-white" : "border border-[#E2E8F0] bg-white"}`} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>
      {tab === "profile" ? (
        <Card>
          <Message text={message} />
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div><dt className="text-xs uppercase text-[#64748B]">Industry</dt><dd>{row.industry || "—"}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">City</dt><dd>{row.city || "—"}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">GST</dt><dd>{row.gstNumber || "—"}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">Notes</dt><dd>{row.notes || "—"}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {deleted ? <AdminClientRemoveButton id={id || ""} redirect /> : (
              <>
                <Button onClick={() => setOpen(true)}>Edit client</Button>
                <Button type="button" variant="secondary" onClick={() => setActive(true)}>Activate</Button>
                <Button type="button" variant="secondary" onClick={() => setActive(false)}>Deactivate</Button>
                <Button type="button" variant="secondary" onClick={resend}>Resend invitation</Button>
                {session.data?.role === "SUPER_ADMIN" ? (
                  <Button type="button" variant="danger" onClick={async () => {
                    try {
                      await api(`/api/admin/records/clients/${id}/delete`, { method: "POST", body: "{}" });
                      window.location.href = `${workspaceBase()}/clients`;
                    } catch (error) {
                      setMessage(error instanceof Error ? error.message : "Delete failed.");
                    }
                  }}>Delete account</Button>
                ) : null}
              </>
            )}
          </div>
          <FormModal open={open} title="Edit client" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save client">
            <Field label="Business name"><Input name="companyName" defaultValue={row.companyName} /></Field>
            <Field label="Industry"><Input name="industry" defaultValue={row.industry} placeholder="Industry" /></Field>
            <Field label="City"><Input name="city" defaultValue={row.city} placeholder="City" /></Field>
            <Field label="GST number"><Input name="gstNumber" defaultValue={row.gstNumber} placeholder="GST number" /></Field>
            <Field label="Notes"><Textarea name="notes" defaultValue={row.notes} /></Field>
          </FormModal>
        </Card>
      ) : (
        <Card>
          <p className="text-sm">{tab}: {(row[tab] || []).length} records</p>
          <ul className="mt-3 space-y-2 text-sm">
            {(row[tab] || []).map((item: any) => <li key={item.publicId || item.id}>{item.publicId || item.title} · {item.status || item.packageSnapshotName || ""}</li>)}
          </ul>
        </Card>
      )}
    </section>
  );
}

export function AdminEmployeesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [departmentId, setDepartmentId] = useState("");
  const [jobRoleId, setJobRoleId] = useState("");
  const departments = useQuery({ queryKey: ["/api/admin/departments"], queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string }> }>("/api/admin/departments") });
  const jobRoles = useQuery({
    queryKey: ["/api/admin/job-roles", departmentId],
    queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string; departmentId: string }> }>(`/api/admin/job-roles?departmentId=${encodeURIComponent(departmentId)}`),
    enabled: Boolean(departmentId),
  });
  const departmentRoles = useMemo(() => (jobRoles.data?.rows || []).filter((row) => row.status === "active"), [jobRoles.data]);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/employees", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), departmentId: departmentId || undefined, jobRoleId: jobRoleId || undefined }) });
    setOpen(false);
    setDepartmentId("");
    setJobRoleId("");
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Team" description="Team members see only the orders assigned to them." actions={<Button onClick={() => setOpen(true)}>Add team member</Button>} />
      <div className="flex flex-wrap gap-3 text-sm">
        <Link className="text-[#163C6D]" to="/admin/departments">Departments</Link>
        <Link className="text-[#163C6D]" to="/admin/job-roles">Job roles</Link>
        <Link className="text-[#163C6D]" to="/admin/administrators">Administrators</Link>
      </div>
      <FormModal open={open} title="Add employee" onClose={() => { setOpen(false); setDepartmentId(""); setJobRoleId(""); }} onSubmit={create} submitLabel="Create employee">
        <Field label="Full name" required><Input name="fullName" required placeholder="Full name" /></Field>
        <Field label="Email" required><Input name="email" type="email" required placeholder="Email" /></Field>
        <Field label="Department">
          <Select name="departmentId" value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setJobRoleId(""); }}>
            <option value="">Select department</option>
            {(departments.data?.rows || []).filter((row) => row.status === "active").map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
        <Field label="Job role">
          <Select name="jobRoleId" value={jobRoleId} onChange={(event) => setJobRoleId(event.target.value)} disabled={!departmentId}>
            <option value="">{departmentId ? "Select job role" : "Select a department first"}</option>
            {departmentRoles.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
      </FormModal>
      <AdminEmployeeRecords />
    </section>
  );
}

function AdminEmployeeRecords() {
  const [q, setQ] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [jobRoleId, setJobRoleId] = useState("");
  const employees = useQuery({ queryKey: ["/api/admin/employees"], queryFn: () => api<{ rows: any[] }>("/api/admin/employees") });
  const departments = useQuery({ queryKey: ["/api/admin/departments"], queryFn: () => api<{ rows: Array<{ id: string; name: string }> }>("/api/admin/departments") });
  const jobRoles = useQuery({
    queryKey: ["/api/admin/job-roles", departmentId],
    queryFn: () => api<{ rows: Array<{ id: string; name: string; departmentId: string }> }>(departmentId ? `/api/admin/job-roles?departmentId=${encodeURIComponent(departmentId)}` : "/api/admin/job-roles"),
  });
  const rows = useMemo(() => {
    return (employees.data?.rows || []).filter((row) => {
      const haystack = `${row.publicId} ${row.user?.firstName || ""} ${row.user?.lastName || ""} ${row.user?.email || ""} ${row.department || ""} ${row.designation || ""} ${row.assignedDepartment?.name || ""} ${row.assignedJobRole?.name || ""}`.toLowerCase();
      const matchesQuery = !q || haystack.includes(q.toLowerCase());
      const matchesDepartment = !departmentId || row.departmentId === departmentId;
      const matchesRole = !jobRoleId || row.jobRoleId === jobRoleId;
      return matchesQuery && matchesDepartment && matchesRole;
    });
  }, [employees.data, q, departmentId, jobRoleId]);
  if (employees.isLoading) return <LoadingState />;
  if (employees.error) return <ErrorState message={(employees.error as Error).message} />;
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">Employee records</h2>
      <p className="mb-4 text-sm text-[#475569]">{rows.length} records in your workspace.</p>
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search employees" />
        <Select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setJobRoleId(""); }}>
          <option value="">All departments</option>
          {(departments.data?.rows || []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </Select>
        <Select value={jobRoleId} onChange={(event) => setJobRoleId(event.target.value)}>
          <option value="">All job roles</option>
          {(jobRoles.data?.rows || []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </Select>
      </div>
      {rows.length === 0 ? <EmptyState title="No employees yet" message="No employees yet. Add your first employee." /> : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const deleted = row.employmentStatus === "deleted" || row.user?.deletedAt;
            const name = deleted ? "Deleted" : `${row.user?.firstName || ""} ${row.user?.lastName || ""}`.trim() || row.user?.email || "";
            const pending = !deleted && row.user?.accountStatus === "PENDING";
            return (
              <li key={row.publicId}>
                <div className="flex items-center gap-3 rounded-xl border border-[#E1DFE2] bg-white p-4">
                  <Link to={`${workspaceBase()}/employees/${row.publicId}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <EmployeeAvatar name={name} src={!deleted && row.user?.profileImage ? `/api/files/profile/${row.user.id}` : ""} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{name}</p>
                      <p className="text-sm text-[#5B6778]">{row.publicId} · {row.assignedDepartment?.name || row.department || "No department"} · {row.assignedJobRole?.name || row.designation || "No designation"}</p>
                    </div>
                  </Link>
                  {deleted ? <AdminEmployeeRemoveButton id={row.publicId} /> : <StatusBadge value={pending ? "Pending Activation" : row.user?.accountStatus || "active"} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AdminEmployeeDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["employee", id], queryFn: () => api<{ row: any }>(`/api/admin/employees/${id}`), enabled: Boolean(id) });
  const departments = useQuery({ queryKey: ["/api/admin/departments"], queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string }> }>("/api/admin/departments") });
  const [departmentId, setDepartmentId] = useState("");
  const [jobRoleId, setJobRoleId] = useState("");
  const selectedDepartmentId = departmentId || query.data?.row?.departmentId || "";
  const jobRoles = useQuery({
    queryKey: ["/api/admin/job-roles", selectedDepartmentId],
    queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string }> }>(`/api/admin/job-roles?departmentId=${encodeURIComponent(selectedDepartmentId)}`),
    enabled: Boolean(selectedDepartmentId),
  });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const deleted = row.employmentStatus === "deleted" || Boolean(row.user?.deletedAt);
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/employees/${id}`, { method: "POST", body: JSON.stringify({ departmentId: departmentId || row.departmentId || null, jobRoleId: jobRoleId || (departmentId && departmentId !== row.departmentId ? null : row.jobRoleId) || null, skills: form.get("skills"), availability: form.get("availability") }) });
    setMessage("Employee updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["employee", id] });
  }
  return (
    <Card>
      <PageHeader title={deleted ? "Deleted" : row.user ? `${row.user.firstName} ${row.user.lastName}` : row.publicId} description={deleted ? "Deleted" : row.user?.email || row.publicId} actions={deleted ? <StatusBadge value="deleted" /> : <Button onClick={() => { setDepartmentId(row.departmentId || ""); setJobRoleId(row.jobRoleId || ""); setOpen(true); }}>Edit employee</Button>} />
      <Message text={message} />
      <p className="text-sm text-[#475569]">{row.assignedJobRole?.name || row.designation || "No job role"} · {row.assignedDepartment?.name || row.department || "No department"}</p>
      {deleted ? <div className="mt-4"><AdminEmployeeRemoveButton id={id || ""} redirect /></div> : <div className="mt-4"><AdminEmployeeDeleteButton id={id || ""} onMessage={setMessage} /></div>}
      <FormModal open={open} title="Edit employee" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save employee">
        <Field label="Department">
          <Select name="departmentId" value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setJobRoleId(""); }}>
            <option value="">Select department</option>
            {(departments.data?.rows || []).filter((item) => item.status === "active" || item.id === row.departmentId).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Job role">
          <Select name="jobRoleId" value={jobRoleId} onChange={(event) => setJobRoleId(event.target.value)} disabled={!departmentId}>
            <option value="">{departmentId ? "Select job role" : "Select a department first"}</option>
            {(jobRoles.data?.rows || []).filter((item) => item.status === "active" || item.id === row.jobRoleId).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Skills"><Textarea name="skills" defaultValue={row.skills} /></Field>
        <Field label="Availability"><Input name="availability" defaultValue={row.availability} /></Field>
      </FormModal>
    </Card>
  );
}

export function AdminEmployeeDeleteButton({ id, onMessage }: { id: string; onMessage: (text: string) => void }) {
  const session = useSession();
  if (session.data?.role !== "SUPER_ADMIN") return null;
  return (
    <Button type="button" variant="danger" onClick={async () => {
      try {
        await api(`/api/admin/records/employees/${id}/delete`, { method: "POST", body: "{}" });
        window.location.href = `${workspaceBase()}/employees`;
      } catch (error) {
        onMessage(error instanceof Error ? error.message : "Delete failed.");
      }
    }}>Delete account</Button>
  );
}

export function AdminEmployeeRemoveButton({ id, redirect = false }: { id: string; redirect?: boolean }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (session.data?.role !== "SUPER_ADMIN") return <StatusBadge value="deleted" />;
  return (
    <Button type="button" variant="danger" disabled={busy} onClick={async () => {
      if (!window.confirm("Remove this deleted employee permanently?")) return;
      setBusy(true);
      try {
        await api(`/api/admin/records/employees/${id}/remove`, { method: "POST", body: "{}" });
        toast("Employee removed.");
        await queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
        await queryClient.invalidateQueries({ queryKey: ["employee", id] });
        if (redirect) window.location.href = `${workspaceBase()}/employees`;
      } catch (error) {
        toast(error instanceof Error ? error.message : "Remove failed.", "error");
      } finally {
        setBusy(false);
      }
    }}>{busy ? "Removing..." : "Remove"}</Button>
  );
}

export function AdminClientRemoveButton({ id, redirect = false }: { id: string; redirect?: boolean }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (session.data?.role !== "SUPER_ADMIN") return <StatusBadge value="deleted" />;
  return (
    <Button type="button" variant="danger" disabled={busy} onClick={async () => {
      if (!window.confirm("Remove this deleted client permanently?")) return;
      setBusy(true);
      try {
        await api(`/api/admin/records/clients/${id}/remove`, { method: "POST", body: "{}" });
        toast("Client removed.");
        await queryClient.invalidateQueries({ queryKey: ["/api/admin/clients"] });
        await queryClient.invalidateQueries({ queryKey: ["client", id] });
        if (redirect) window.location.href = `${workspaceBase()}/clients`;
      } catch (error) {
        toast(error instanceof Error ? error.message : "Remove failed.", "error");
      } finally {
        setBusy(false);
      }
    }}>{busy ? "Removing..." : "Remove"}</Button>
  );
}

export function AdminAdministratorsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/administrators", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), role: "SUPER_ADMIN" }) });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/administrators"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Administrators" description="Admins can manage the full workspace, including other administrators." actions={<Button onClick={() => setOpen(true)}>Add administrator</Button>} />
      <FormModal open={open} title="Add administrator" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create administrator">
        <Field label="Full name" required><Input name="fullName" required placeholder="Full name" /></Field>
        <Field label="Email" required><Input name="email" type="email" required placeholder="Email" /></Field>
      </FormModal>
      <ResourceListPage nested title="Administrator records" endpoint="/api/admin/administrators" detailBase="/admin/administrators" idKey="id" emptyTitle="No administrators" emptyMessage="Add an administrator to share workspace management." columns={[{ key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "administratorRole", label: "Role" }, { key: "accountStatus", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminAdministratorDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["administrator", id], queryFn: () => api<{ row: any }>(`/api/admin/administrators/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const deleted = Boolean(row.user?.deletedAt);
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/administrators/${id}`, { method: "POST", body: JSON.stringify({ department: form.get("department"), notes: form.get("notes") }) });
    setMessage("Administrator updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["administrator", id] });
  }
  return (
    <Card>
      <PageHeader title={deleted ? "Deleted" : `${row.user?.firstName || ""} ${row.user?.lastName || ""}`.trim() || row.user?.email || "Administrator"} actions={deleted ? <StatusBadge value="deleted" /> : <Button onClick={() => setOpen(true)}>Edit administrator</Button>} />
      <Message text={message} />
      <p className="text-sm text-[#475569]">{deleted ? "Deleted" : row.user?.email || "No email"}</p>
      <p className="mt-1 text-sm text-[#475569]">{administratorRoleLabel(row.administratorRole)} · {row.department || "No department"}</p>
      {deleted ? null : <div className="mt-2"><StatusBadge value={row.user?.accountStatus || "active"} /></div>}
      {session.data?.role === "SUPER_ADMIN" && !deleted ? (
        <Button className="mt-4" type="button" variant="danger" onClick={async () => {
          try {
            await api(`/api/admin/records/administrators/${id}/delete`, { method: "POST", body: "{}" });
            window.location.href = "/admin/administrators";
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Delete failed.");
          }
        }}>Delete account</Button>
      ) : null}
      <FormModal open={open} title="Edit administrator" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save administrator">
        <Field label="Department"><Input name="department" defaultValue={row.department} /></Field>
        <Field label="Notes"><Textarea name="notes" defaultValue={row.notes} /></Field>
      </FormModal>
    </Card>
  );
}

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const clients = useLookup("/api/admin/clients", (row) => row.publicId && row.accountStatus !== "deleted" ? { value: String(row.publicId), label: String(row.companyName || row.name || row.publicId), hint: String(row.email || "") } : null);
  const packages = useLookup("/api/admin/packages", (row) => row.slug ? { value: String(row.slug), label: String(row.name || row.slug) } : null);
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/orders", { method: "POST", body: JSON.stringify({ clientId: form.get("clientId"), packageSlug: form.get("packageSlug"), title: form.get("title"), requirements: form.get("requirements") }) });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Orders" description="Client orders generated from approved packages, plus any extra orders you create." actions={<Button onClick={() => setOpen(true)}>Create Order</Button>} />
      <FormModal open={open} title="Create order" size="complex" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create order">
        <SearchSelect name="clientId" label="Client" required options={clients.options} placeholder="Search clients" />
        <SearchSelect name="packageSlug" label="Package" required options={packages.options} placeholder="Search packages" />
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <Field label="Requirements"><Textarea name="requirements" placeholder="Requirements" /></Field>
        <p className="text-sm text-[#475569]">You can add more than one order to the same package. Clients can request revisions 2 times only on each order.</p>
      </FormModal>
      <ResourceListPage nested title="Order records" endpoint="/api/admin/orders" detailBase="/admin/orders" emptyTitle="No orders yet" emptyMessage="No orders yet. Orders will appear here when created." extraFilters={[{ key: "packageSnapshotName", allLabel: "All packages" }, { key: "clientName", allLabel: "All clients" }, { key: "assignedNames", allLabel: "All assignments" }]} columns={[{ key: "publicId", label: "Order" }, { key: "title", label: "Order name" }, { key: "clientName", label: "Client" }, { key: "packageSnapshotName", label: "Package" }, { key: "assignedNames", label: "Team" }, { key: "workflowStage", label: "Stage", status: true }, { key: "expectedDeliveryDate", label: "Due" }]} />
    </section>
  );
}

const TASK_FILTERS = ["submitted", "assigned", "in_progress", "in_production", "quality_check", "rejected", "submitted_to_client", "approved", "completed"];

export function AdminTasksPage() {
  const queryClient = useQueryClient();
  const orders = useLookup("/api/admin/orders", (row) => row.publicId ? { value: String(row.publicId), label: String(row.title || row.publicId), hint: `${row.clientName || ""} · Revisions ${row.revisionsUsed || 0} of 2` } : null);
  const employees = useLookup("/api/admin/assignable-employees", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const tasks = useQuery({ queryKey: ["/api/admin/tasks"], queryFn: () => api<{ rows: any[] }>("/api/admin/tasks") });
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/tasks", { method: "POST", body: JSON.stringify({ orderId: form.get("orderId"), title: form.get("title"), description: form.get("description"), assignedEmployeeId: form.get("assignedEmployeeId") || undefined }) });
    setOpen(false);
    setSelectedOrderId("");
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/tasks"] });
  }
  const rows = (tasks.data?.rows || []).filter((row) => !filter || row.status === filter || (filter === "quality_check" && row.status === "review"));
  return (
    <section className="space-y-6">
      <PageHeader title="Tasks" description="Review client submissions, assign employees and complete quality checks." actions={<Button onClick={() => setOpen(true)}>Add Task</Button>} />
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Submitted" value={(tasks.data?.rows || []).filter((row) => row.status === "submitted").length} />
        <MetricCard label="Quality check" value={(tasks.data?.rows || []).filter((row) => ["quality_check", "review"].includes(row.status)).length} />
        <MetricCard label="Rejected" value={(tasks.data?.rows || []).filter((row) => row.status === "rejected").length} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant={filter ? "secondary" : "primary"} onClick={() => setFilter("")}>All</Button>
        {TASK_FILTERS.map((status) => <Button key={status} variant={filter === status ? "primary" : "secondary"} onClick={() => setFilter(status)}>{status.replace(/_/g, " ")}</Button>)}
      </div>
      <FormModal open={open} title="Add task" size="complex" onClose={() => { setOpen(false); setSelectedOrderId(""); }} onSubmit={create} submitLabel="Create task">
        <SearchSelect name="orderId" label="Order" required options={orders.options} placeholder="Search orders" value={selectedOrderId} onChange={setSelectedOrderId} />
        <p className="text-sm text-[#475569]">An order can have more than one task. Clients can request revisions 2 times only.{selectedOrderId ? ` Selected order has used ${(orders.data?.rows || []).find((row) => String(row.publicId) === selectedOrderId)?.revisionsUsed || 0} of 2.` : ""}</p>
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <SearchSelect name="assignedEmployeeId" label="Assignee" options={employees.options} placeholder="Search employees" />
      </FormModal>
      {rows.length === 0 ? <EmptyState title="No tasks yet" message="No tasks yet. Create or assign your first task." /> : <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full text-left text-[13px]">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
            <tr>{["Task", "Title", "Client", "Order", "Submitted", "Priority", "Status", "Assignee", "Deadline"].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.publicId} className="border-b border-[#E2E8F0]">
                <td className="px-4 py-3"><Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`/admin/tasks/${row.publicId}`}>Open task</Link></td>
                <td className="px-4 py-3">{row.title}</td>
                <td className="px-4 py-3">{row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName}</td>
                <td className="px-4 py-3">{row.order?.publicId}</td>
                <td className="px-4 py-3">{new Date(row.createdAt).toLocaleDateString("en-IN")}</td>
                <td className="px-4 py-3">{row.priority}</td>
                <td className="px-4 py-3"><StatusBadge value={row.status} /></td>
                <td className="px-4 py-3">{row.assignedEmployee ? (row.assignedEmployee.employmentStatus === "deleted" || row.assignedEmployee.user?.deletedAt ? "Deleted" : `${row.assignedEmployee.user?.firstName || ""} ${row.assignedEmployee.user?.lastName || ""}`.trim()) : "Unassigned"}</td>
                <td className="px-4 py-3">{row.expectedDeliveryDate ? new Date(row.expectedDeliveryDate).toLocaleDateString("en-IN") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </section>
  );
}

export function AdminTaskDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const employees = useLookup("/api/admin/assignable-employees", (row) => row.id ? { value: String(row.id), label: String(row.name || row.publicId), hint: `${row.role || ""} · ${row.email || ""}` } : null);
  const [message, setMessage] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [rejectFiles, setRejectFiles] = useState<File[]>([]);
  const query = useQuery({ queryKey: ["admin-task", id], queryFn: () => api<{ row: any }>(`/api/admin/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  const assignee = row.assignedEmployee ? (row.assignedEmployee.employmentStatus === "deleted" || row.assignedEmployee.user?.deletedAt ? "Deleted" : `${row.assignedEmployee.user?.firstName || ""} ${row.assignedEmployee.user?.lastName || ""}`.trim()) : "Unassigned";
  async function assign(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/tasks/${id}/assign`, { method: "POST", body: JSON.stringify({ assignedEmployeeId: form.get("assignedEmployeeId"), priority: form.get("priority"), deadline: form.get("deadline"), instructions: form.get("instructions") }) });
    toast("Task assigned.");
    setAssignOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-task", id] });
  }
  async function reject(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    rejectFiles.forEach((file) => form.append("files", file));
    await apiUpload(`/api/admin/tasks/${id}/quality/reject`, form);
    toast("Task returned to the employee.");
    setRejectOpen(false);
    setRejectFiles([]);
    await queryClient.invalidateQueries({ queryKey: ["admin-task", id] });
  }
  async function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/tasks/${id}/comments`, { method: "POST", body: JSON.stringify({ body: form.get("body"), internal: form.get("internal") === "on" }) });
    await queryClient.invalidateQueries({ queryKey: ["admin-task", id] });
  }
  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title} description={`${row.publicId} · ${row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName || ""} · ${row.order?.publicId || ""}`} actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setAssignOpen(true)}>{row.assignedEmployeeId ? "Reassign Employee" : "Assign Employee"}</Button>
            {["quality_check", "review"].includes(row.status) ? <Button onClick={async () => { await api(`/api/admin/tasks/${id}/quality/approve`, { method: "POST", body: "{}" }); toast("Submitted to client."); await queryClient.invalidateQueries({ queryKey: ["admin-task", id] }); }}>Approve and Submit to Client</Button> : null}
            {["quality_check", "review"].includes(row.status) ? <Button variant="danger" onClick={() => setRejectOpen(true)}>Reject and Return to Employee</Button> : null}
            {row.status === "approved" ? <Button variant="secondary" onClick={async () => { await api(`/api/admin/tasks/${id}/complete`, { method: "POST", body: "{}" }); await queryClient.invalidateQueries({ queryKey: ["admin-task", id] }); }}>Mark completed</Button> : null}
          </div>
        } />
        <div className="flex flex-wrap gap-2"><StatusBadge value={row.status} /><StatusBadge value={row.priority} /></div>
        <div className="mt-4"><WorkflowTracker kind="task" current={row.status} /></div>
        <Message text={message} />
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="text-[#64748B]">Assigned employee</dt><dd>{assignee}</dd></div>
          <div><dt className="text-[#64748B]">Deadline</dt><dd>{row.expectedDeliveryDate ? new Date(row.expectedDeliveryDate).toLocaleDateString("en-IN") : "—"}</dd></div>
          <div><dt className="text-[#64748B]">Submitted</dt><dd>{new Date(row.createdAt).toLocaleString("en-IN")}</dd></div>
          <div><dt className="text-[#64748B]">Related order</dt><dd><Link className="text-[#163C6D]" to={`/admin/orders/${row.order?.publicId}`}>{row.order?.title || row.order?.publicId}</Link></dd></div>
        </dl>
        <p className="mt-4 text-sm text-[#475569]">{row.description}</p>
        {row.referenceLinks ? <p className="mt-2 text-sm text-[#475569]">{row.referenceLinks}</p> : null}
        {row.internalNotes ? <p className="mt-2 text-sm text-[#475569]">Assignment instructions: {row.internalNotes}</p> : null}
        <FormModal open={assignOpen} title="Assign employee" size="complex" onClose={() => setAssignOpen(false)} onSubmit={assign} submitLabel="Assign Task">
          <p className="text-sm text-[#475569]">{row.publicId} · {row.title}</p>
          <p className="text-sm text-[#475569]">{row.order?.publicId} · {row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName}</p>
          {employees.options.length === 0 ? <p className="text-sm text-[#DC2626]">No eligible active employees are available in this organization.</p> : null}
          <SearchSelect name="assignedEmployeeId" label="Employee" required options={employees.options} value={row.assignedEmployeeId || ""} placeholder="Search employees" />
          <Field label="Priority">
            <Select name="priority" defaultValue={row.priority}>
              {["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}
            </Select>
          </Field>
          <Field label="Deadline"><Input name="deadline" type="date" defaultValue={row.expectedDeliveryDate ? String(row.expectedDeliveryDate).slice(0, 10) : ""} /></Field>
          <Field label="Assignment instructions"><Textarea name="instructions" defaultValue={row.internalNotes} /></Field>
        </FormModal>
        <FormModal open={rejectOpen} title="Reject and return to employee" size="complex" onClose={() => setRejectOpen(false)} onSubmit={reject} submitLabel="Confirm Rejection">
          <Field label="Rejection reason" required><Input name="reason" required placeholder="Rejection reason" /></Field>
          <Field label="Correction notes" required><Textarea name="notes" required placeholder="Detailed correction notes" /></Field>
          <Field label="Revised deadline"><Input name="deadline" type="date" /></Field>
          <MultiFileUploader files={rejectFiles} onChange={setRejectFiles} />
        </FormModal>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Client attachments</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => item.purpose === "client_requirement").map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Employee submissions</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.deliverables || []).map((item: any) => <li key={item.id}>{item.title} · v{item.version} · {item.releaseStatus}</li>)}</ul>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => String(item.purpose || "").startsWith("deliverable") || item.purpose === "production").map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Quality review notes</h2>
        <ul className="mt-3 space-y-2 text-sm">{(row.comments || []).filter((item: any) => item.internal).map((item: any) => <li key={item.id}>{item.body}</li>)}</ul>
      </Card>
      <Card>
        <form className="space-y-3" onSubmit={comment}>
          <h2 className="text-sm font-semibold">Comments</h2>
          <Textarea name="body" required />
          <label className="flex gap-2 text-sm"><input name="internal" type="checkbox" defaultChecked /> Internal note</label>
          <Button>Add comment</Button>
        </form>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Activity history</h2>
        <div className="mt-4"><ActivityTimeline events={(row.statusHistory || []).map((item: any) => ({ id: item.id, event: `${item.fromStatus || "created"} to ${item.toStatus}`, message: item.note, createdAt: item.createdAt }))} /></div>
      </Card>
      <Card>
        <h2 className="text-sm font-semibold">Task files</h2>
        <Button className="mt-3" onClick={() => setUploadOpen(true)}>Upload task file</Button>
        <ul className="mt-3 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => !item.deletedAt).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
        <FormModal open={uploadOpen} title="Upload task file" onClose={() => setUploadOpen(false)} onSubmit={async (event) => {
          const form = new FormData(event.currentTarget);
          form.set("taskId", row.id);
          form.set("purpose", "task");
          await api("/api/admin/uploads", { method: "POST", body: form });
          setMessage("File uploaded.");
          setUploadOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["admin-task", id] });
        }} submitLabel="Upload">
          <FileUploader required />
        </FormModal>
      </Card>
    </section>
  );
}

export function AdminServicesPage() {
  return <ResourceListPage title="Services" endpoint="/api/admin/services" detailBase={`${workspaceBase()}/services`} idKey="slug" columns={[{ key: "name", label: "Name" }, { key: "slug", label: "Slug" }, { key: "publicationStatus", label: "Status", status: true }]} />;
}

export function AdminServiceDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["service", id], queryFn: () => api<{ row: any }>(`/api/admin/services/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/services/${id}`, { method: "POST", body: JSON.stringify({ name: form.get("name"), description: form.get("description"), publicationStatus: form.get("publicationStatus"), homepageVisible: form.get("homepageVisible") === "on" }) });
    setMessage("Service updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["service", id] });
  }
  return (
    <Card>
      <PageHeader title={row.name} actions={<Button onClick={() => setOpen(true)}>Edit service</Button>} />
      <Message text={message} />
      <p className="text-sm text-[#475569]">{row.description}</p>
      <ul className="mt-4 space-y-2 text-sm">{(row.packages || []).map((pkg: any) => <li key={pkg.slug}><Link className="text-[#163C6D]" to={`${workspaceBase()}/packages/${pkg.slug}`}>{pkg.name}</Link></li>)}</ul>
      <FormModal open={open} title="Edit service" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save service">
        <Field label="Name"><Input name="name" defaultValue={row.name} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={row.description} /></Field>
        <Field label="Publication">
          <Select name="publicationStatus" defaultValue={row.publicationStatus}>
            <option value="draft">draft</option>
            <option value="published">published</option>
          </Select>
        </Field>
        <label className="flex gap-2 text-sm"><input name="homepageVisible" type="checkbox" defaultChecked={row.homepageVisible} /> Homepage visible</label>
      </FormModal>
    </Card>
  );
}

export function AdminContractsPage() {
  const queryClient = useQueryClient();
  const clients = useLookup("/api/admin/clients", (row) => row.publicId && row.accountStatus !== "deleted" ? { value: String(row.publicId), label: String(row.companyName || row.name || row.publicId) } : null);
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/contracts", { method: "POST", body: JSON.stringify({ clientId: form.get("clientId"), title: form.get("title"), value: Number(form.get("value") || 0), notes: form.get("notes") }) });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/contracts"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Contracts" description="Client contracts and uploaded documents." actions={<Button onClick={() => setOpen(true)}>Upload Contract</Button>} />
      <FormModal open={open} title="Create contract" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create contract">
        <SearchSelect name="clientId" label="Client" required options={clients.options} placeholder="Search clients" />
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <Field label="Value"><CurrencyInput name="value" type="number" placeholder="Value" /></Field>
        <Field label="Notes"><Textarea name="notes" placeholder="Notes" /></Field>
      </FormModal>
      <ResourceListPage nested title="Contract records" endpoint="/api/admin/contracts" detailBase={`${workspaceBase()}/contracts`} columns={[{ key: "publicId", label: "Contract" }, { key: "title", label: "Title" }, { key: "clientName", label: "Client" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminContractDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const query = useQuery({ queryKey: ["contract", id], queryFn: () => api<{ row: any }>(`/api/admin/contracts/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/contracts/${id}`, { method: "POST", body: JSON.stringify({ title: form.get("title"), status: form.get("status"), notes: form.get("notes"), value: Number(form.get("value") || 0) }) });
    setMessage("Contract updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["contract", id] });
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/contracts/${id}/upload`, { method: "POST", body: form });
    setMessage("Contract file uploaded.");
    setUploadOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["contract", id] });
  }
  return (
    <section className="space-y-6">
      <Card>
        <PageHeader title={row.title} description={formatINR(row.value)} actions={<Button onClick={() => setOpen(true)}>Edit contract</Button>} />
        <Message text={message} />
        <StatusBadge value={row.status} />
        <p className="mt-3 text-sm text-[#475569]">{row.notes}</p>
        <div className="mt-4 flex gap-2">
          <Button type="button" variant="secondary" onClick={() => setUploadOpen(true)}>Upload contract file</Button>
          <Button type="button" variant="secondary" onClick={async () => { await api(`/api/admin/contracts/${id}/archive`, { method: "POST", body: "{}" }); setMessage("Contract archived."); }}>Archive</Button>
        </div>
      </Card>
      <FormModal open={open} title="Edit contract" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save contract">
        <Field label="Title"><Input name="title" defaultValue={row.title} /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={row.status}>
            {["draft", "active", "expired", "terminated"].map((status) => <option key={status}>{status}</option>)}
          </Select>
        </Field>
        <Field label="Value"><CurrencyInput name="value" type="number" defaultValue={row.value} /></Field>
        <Field label="Notes"><Textarea name="notes" defaultValue={row.notes} /></Field>
      </FormModal>
      <FormModal open={uploadOpen} title="Upload contract file" onClose={() => setUploadOpen(false)} onSubmit={upload} submitLabel="Upload">
        <FileUploader required />
      </FormModal>
    </section>
  );
}

export function AdminDeliverablesPage() {
  const queryClient = useQueryClient();
  const orders = useLookup("/api/admin/orders", (row) => row.publicId ? { value: String(row.publicId), label: String(row.title || row.publicId), hint: String(row.clientName || "") } : null);
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["admin-deliverables"], queryFn: () => api<{ rows: any[] }>("/api/admin/deliverables") });
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/deliverables", { method: "POST", body: form });
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-deliverables"] });
  }
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <section className="space-y-6">
      <PageHeader title="Deliverables" description="Upload production files and release approved work to clients." actions={<Button onClick={() => setOpen(true)}>Upload Deliverable</Button>} />
      <FormModal open={open} title="Upload deliverable" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Upload">
        <SearchSelect name="orderId" label="Order" required options={orders.options} placeholder="Search orders" />
        <Field label="Title" required><Input name="title" required placeholder="Title" /></Field>
        <FileUploader />
      </FormModal>
      <ul className="space-y-3">
        {(query.data?.rows || []).map((row) => (
          <li key={row.publicId} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div>
              <p className="font-semibold">{row.title}</p>
              <StatusBadge value={row.releaseStatus} />
            </div>
            {row.releaseStatus !== "released" ? (
              <Button onClick={async () => {
                await api(`/api/admin/deliverables/${row.publicId}/release`, { method: "POST", body: "{}" });
                await queryClient.invalidateQueries({ queryKey: ["admin-deliverables"] });
              }}>Release to client</Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AdminPaymentDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["payment", id], queryFn: () => api<{ row: any }>(`/api/admin/payments/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function record(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/payments/${id}/record`, { method: "POST", body: JSON.stringify({ amountReceived: Number(form.get("amountReceived")), method: form.get("method"), reference: form.get("reference"), notes: form.get("notes") }) });
    setMessage("Manual payment recorded.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["payment", id] });
  }
  return (
    <Card>
      <PageHeader title={row.publicId} description={`${row.client?.accountStatus === "deleted" || row.client?.user?.deletedAt ? "Deleted" : row.client?.companyName} · billed ${formatINR(row.amount)} · received ${formatINR(row.amountReceived)}`} actions={<Button onClick={() => setOpen(true)}>Record Payment</Button>} />
      <StatusBadge value={row.status} />
      <Message text={message} />
      <FormModal open={open} title="Record payment" onClose={() => setOpen(false)} onSubmit={record} submitLabel="Record payment">
        <Field label="Amount received"><CurrencyInput name="amountReceived" type="number" defaultValue={row.amountReceived} /></Field>
        <Field label="Method"><Input name="method" defaultValue={row.method} placeholder="Method" /></Field>
        <Field label="Reference"><Input name="reference" defaultValue={row.reference} placeholder="Reference" /></Field>
        <Field label="Notes"><Textarea name="notes" defaultValue={row.notes} /></Field>
      </FormModal>
    </Card>
  );
}
