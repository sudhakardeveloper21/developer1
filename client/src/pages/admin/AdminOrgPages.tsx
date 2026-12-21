import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";
import { Button, Card, ErrorState, Field, Input, LoadingState, PageHeader, Select, StatusBadge, Textarea } from "../../components/ui";
import { FormModal } from "../../components/FormModal";
import { useToast } from "../../components/Toast";

function Message({ text }: { text: string }) {
  return text ? <p className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-sm">{text}</p> : null;
}

export function AdminDepartmentsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/departments", { method: "POST", body: JSON.stringify({ name: form.get("name"), description: form.get("description"), status: form.get("status") }) });
    toast("Department created.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/departments"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Departments" description="Create departments used when assigning employees." actions={<Button onClick={() => setOpen(true)}>Add Department</Button>} />
      <FormModal open={open} title="Add department" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create department">
        <Field label="Name" required><Input name="name" required placeholder="Department name" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <Field label="Status">
          <Select name="status" defaultValue="active">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </Field>
      </FormModal>
      <ResourceListPage nested title="Department records" endpoint="/api/admin/departments" detailBase={`${workspaceBase()}/departments`} idKey="id" emptyTitle="No departments yet" emptyMessage="No departments yet. Create your first department." columns={[{ key: "publicId", label: "Department ID" }, { key: "name", label: "Department" }, { key: "jobRoleCount", label: "Job roles" }, { key: "employeeCount", label: "Employees" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminDepartmentDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["department", id], queryFn: () => api<{ row: any }>(`/api/admin/departments/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/departments/${id}`, { method: "POST", body: JSON.stringify({ name: form.get("name"), description: form.get("description"), status: form.get("status") }) });
    setMessage("Department updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["department", id] });
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/departments"] });
  }
  return (
    <Card>
      <PageHeader title={row.name} description={row.description || "No description"} actions={<Button onClick={() => setOpen(true)}>Edit department</Button>} />
      <Message text={message} />
      <div className="flex flex-wrap gap-3 text-sm text-[#475569]">
        <StatusBadge value={row.status} />
        <span>{row.employeeCount || 0} employees</span>
        <span>{(row.jobRoles || []).length} job roles</span>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {(row.jobRoles || []).map((role: any) => <li key={role.id}>{role.name} · {role.status}</li>)}
      </ul>
      <FormModal open={open} title="Edit department" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save department">
        <Field label="Name" required><Input name="name" required defaultValue={row.name} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={row.description} /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={row.status}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </Field>
      </FormModal>
    </Card>
  );
}

export function AdminJobRolesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const departments = useQuery({ queryKey: ["/api/admin/departments"], queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string }> }>("/api/admin/departments") });
  async function create(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api("/api/admin/job-roles", { method: "POST", body: JSON.stringify({ departmentId: form.get("departmentId"), name: form.get("name"), description: form.get("description"), status: form.get("status") }) });
    toast("Job role created.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/job-roles"] });
  }
  return (
    <section className="space-y-6">
      <PageHeader title="Job Roles" description="Create department-based job roles for employee assignment." actions={<Button onClick={() => setOpen(true)}>Add Job Role</Button>} />
      <FormModal open={open} title="Add job role" onClose={() => setOpen(false)} onSubmit={create} submitLabel="Create job role">
        <Field label="Department" required>
          <Select name="departmentId" required defaultValue="">
            <option value="">Select department</option>
            {(departments.data?.rows || []).filter((row) => row.status === "active").map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </Select>
        </Field>
        <Field label="Name" required><Input name="name" required placeholder="Job role name" /></Field>
        <Field label="Description"><Textarea name="description" placeholder="Description" /></Field>
        <Field label="Status">
          <Select name="status" defaultValue="active">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </Field>
      </FormModal>
      <ResourceListPage nested title="Job role records" endpoint="/api/admin/job-roles" detailBase={`${workspaceBase()}/job-roles`} idKey="id" emptyTitle="No job roles yet" emptyMessage="No job roles yet. Create your first job role." columns={[{ key: "publicId", label: "Role ID" }, { key: "name", label: "Job role" }, { key: "departmentName", label: "Department" }, { key: "employeeCount", label: "Employees" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminJobRoleDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["job-role", id], queryFn: () => api<{ row: any }>(`/api/admin/job-roles/${id}`), enabled: Boolean(id) });
  const departments = useQuery({ queryKey: ["/api/admin/departments"], queryFn: () => api<{ rows: Array<{ id: string; name: string; status: string }> }>("/api/admin/departments") });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/job-roles/${id}`, { method: "POST", body: JSON.stringify({ departmentId: form.get("departmentId"), name: form.get("name"), description: form.get("description"), status: form.get("status") }) });
    setMessage("Job role updated.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["job-role", id] });
    await queryClient.invalidateQueries({ queryKey: ["/api/admin/job-roles"] });
  }
  return (
    <Card>
      <PageHeader title={row.name} description={`${row.departmentName || row.department?.name || "No department"}`} actions={<Button onClick={() => setOpen(true)}>Edit job role</Button>} />
      <Message text={message} />
      <div className="flex flex-wrap gap-3 text-sm text-[#475569]">
        <StatusBadge value={row.status} />
        <span>{row.employeeCount || 0} employees</span>
      </div>
      <p className="mt-3 text-sm text-[#475569]">{row.description || "No description"}</p>
      <FormModal open={open} title="Edit job role" onClose={() => setOpen(false)} onSubmit={save} submitLabel="Save job role">
        <Field label="Department" required>
          <Select name="departmentId" required defaultValue={row.departmentId}>
            {(departments.data?.rows || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Name" required><Input name="name" required defaultValue={row.name} /></Field>
        <Field label="Description"><Textarea name="description" defaultValue={row.description} /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={row.status}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </Field>
      </FormModal>
    </Card>
  );
}
