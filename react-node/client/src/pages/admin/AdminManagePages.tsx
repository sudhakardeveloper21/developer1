import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api";
import { ResourceListPage } from "../shared/ResourceListPage";
import { workspaceBase } from "../../utils/workspace";
import { useSession } from "../../hooks/useSession";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusBadge } from "../../components/StatusBadge";

function Message({ text }: { text: string }) {
  return text ? <p className="rounded-xl bg-white px-4 py-3 text-sm">{text}</p> : null;
}

export function AdminLeadsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/leads", { method: "POST", body: JSON.stringify({ name: form.get("name"), email: form.get("email"), phone: form.get("phone"), company: form.get("company"), notes: form.get("notes") }) });
      setMessage("Lead created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create lead</h2>
        <input name="name" required placeholder="Name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="email" type="email" placeholder="Email" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="phone" placeholder="Phone" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="company" placeholder="Company" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="notes" placeholder="Notes" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save lead</button>
      </form>
      <ResourceListPage title="Leads" endpoint="/api/admin/leads" detailBase={`${workspaceBase()}/leads`} columns={[{ key: "publicId", label: "Lead" }, { key: "name", label: "Name" }, { key: "company", label: "Company" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminLeadDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["lead", id], queryFn: () => api<{ row: any }>(`/api/admin/leads/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/leads/${id}`, { method: "POST", body: JSON.stringify({ name: form.get("name"), status: form.get("status"), notes: form.get("notes") }) });
    setMessage("Lead updated.");
    await queryClient.invalidateQueries({ queryKey: ["lead", id] });
  }
  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.publicId}</h1>
      <Message text={message} />
      <input name="name" defaultValue={row.name} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <select name="status" defaultValue={row.status} className="mt-3 w-full rounded-xl border px-3 py-2">
        {["new", "contacted", "qualified", "converted", "lost"].map((status) => <option key={status}>{status}</option>)}
      </select>
      <textarea name="notes" defaultValue={row.notes} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <p className="mt-3 text-sm">{row.email} · {row.phone} · {row.company}</p>
      <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save lead</button>
    </form>
  );
}

export function AdminClientsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/clients", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), companyName: form.get("companyName"), phone: form.get("phone") }) });
      setMessage("Client created. An activation email was sent if SMTP is configured.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/clients"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create client</h2>
        <input name="fullName" required placeholder="Full name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="email" type="email" required placeholder="Email" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="companyName" required placeholder="Business name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="phone" placeholder="Phone" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create client</button>
      </form>
      <ResourceListPage title="Clients" endpoint="/api/admin/clients" detailBase={`${workspaceBase()}/clients`} columns={[{ key: "publicId", label: "Client" }, { key: "companyName", label: "Business" }, { key: "email", label: "Email" }, { key: "accountStatus", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminClientDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["client", id], queryFn: () => api<{ row: any }>(`/api/admin/clients/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/clients/${id}`, { method: "POST", body: JSON.stringify({ companyName: form.get("companyName"), industry: form.get("industry"), city: form.get("city"), gstNumber: form.get("gstNumber"), notes: form.get("notes") }) });
    setMessage("Client updated.");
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
      <form className="rounded-3xl bg-white p-6" onSubmit={save}>
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.companyName}</h1>
        <p className="mt-2 text-sm">{row.publicId} · {row.user?.email}</p>
        <Message text={message} />
        <input name="companyName" defaultValue={row.companyName} className="mt-4 w-full rounded-xl border px-3 py-2" />
        <input name="industry" defaultValue={row.industry} placeholder="Industry" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="city" defaultValue={row.city} placeholder="City" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="gstNumber" defaultValue={row.gstNumber} placeholder="GST number" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="notes" defaultValue={row.notes} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save client</button>
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={() => setActive(true)}>Activate</button>
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={() => setActive(false)}>Deactivate</button>
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={resend}>Resend invitation</button>
          {session.data?.role === "SUPER_ADMIN" ? (
            <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={async () => {
              try {
                await api(`/api/admin/records/clients/${id}/delete`, { method: "POST", body: "{}" });
                window.location.href = `${workspaceBase()}/clients`;
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Delete failed.");
              }
            }}>Delete account</button>
          ) : null}
        </div>
      </form>
      <div className="rounded-3xl bg-white p-6 text-sm">
        <p>Subscriptions: {(row.subscriptions || []).length}</p>
        <p>Orders: {(row.orders || []).length}</p>
        <p>Payments: {(row.payments || []).length}</p>
        <p>Contracts: {(row.contracts || []).length}</p>
      </div>
    </section>
  );
}

export function AdminEmployeesPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/employees", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), role: form.get("role"), designation: form.get("designation") }) });
      setMessage("Employee created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create employee</h2>
        <input name="fullName" required placeholder="Full name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="email" type="email" required placeholder="Email" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <select name="role" className="mt-3 w-full rounded-xl border px-3 py-2">
          <option value="PRODUCER">Producer</option>
          <option value="QUALITY_ANALYST">Quality analyst</option>
        </select>
        <input name="designation" placeholder="Designation" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create employee</button>
      </form>
      <ResourceListPage title="Employees" endpoint="/api/admin/employees" detailBase={`${workspaceBase()}/employees`} columns={[{ key: "publicId", label: "Employee" }, { key: "name", label: "Name" }, { key: "designation", label: "Designation" }, { key: "role", label: "Role" }]} />
    </section>
  );
}

export function AdminEmployeeDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["employee", id], queryFn: () => api<{ row: any }>(`/api/admin/employees/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/employees/${id}`, { method: "POST", body: JSON.stringify({ designation: form.get("designation"), department: form.get("department"), skills: form.get("skills"), availability: form.get("availability") }) });
    setMessage("Employee updated.");
    await queryClient.invalidateQueries({ queryKey: ["employee", id] });
  }
  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.publicId}</h1>
      <p className="mt-2 text-sm">{row.user?.email} · {row.user?.role}</p>
      <Message text={message} />
      <input name="designation" defaultValue={row.designation} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <input name="department" defaultValue={row.department} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <textarea name="skills" defaultValue={row.skills} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="availability" defaultValue={row.availability} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save employee</button>
        <AdminEmployeeDeleteButton id={id || ""} onMessage={setMessage} />
      </div>
    </form>
  );
}

export function AdminEmployeeDeleteButton({ id, onMessage }: { id: string; onMessage: (text: string) => void }) {
  const session = useSession();
  if (session.data?.role !== "SUPER_ADMIN") return null;
  return (
    <button type="button" className="mt-3 rounded-full border px-4 py-2 text-sm" onClick={async () => {
      try {
        await api(`/api/admin/records/employees/${id}/delete`, { method: "POST", body: "{}" });
        window.location.href = `${workspaceBase()}/employees`;
      } catch (error) {
        onMessage(error instanceof Error ? error.message : "Delete failed.");
      }
    }}>Delete account</button>
  );
}

export function AdminAdministratorsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/administrators", { method: "POST", body: JSON.stringify({ email: form.get("email"), fullName: form.get("fullName"), role: form.get("role") }) });
      setMessage("Administrator created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/administrators"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create administrator</h2>
        <input name="fullName" required placeholder="Full name" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="email" type="email" required placeholder="Email" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <select name="role" className="mt-3 w-full rounded-xl border px-3 py-2">
          <option value="STUDIO_MANAGER">Studio manager</option>
          <option value="SALES_EXECUTIVE">Sales executive</option>
          <option value="ACCOUNT_MANAGER">Account manager</option>
          <option value="SUPER_ADMIN">Super admin</option>
        </select>
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create administrator</button>
      </form>
      <ResourceListPage title="Administrators" endpoint="/api/admin/administrators" detailBase="/admin/administrators" idKey="id" columns={[{ key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "administratorRole", label: "Role" }]} />
    </section>
  );
}

export function AdminAdministratorDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["administrator", id], queryFn: () => api<{ row: any }>(`/api/admin/administrators/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/administrators/${id}`, { method: "POST", body: JSON.stringify({ department: form.get("department"), notes: form.get("notes") }) });
    setMessage("Administrator updated.");
    await queryClient.invalidateQueries({ queryKey: ["administrator", id] });
  }
  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.user?.email}</h1>
      <Message text={message} />
      <input name="department" defaultValue={row.department} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <textarea name="notes" defaultValue={row.notes} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save administrator</button>
        {session.data?.role === "SUPER_ADMIN" ? (
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={async () => {
            try {
              await api(`/api/admin/records/administrators/${id}/delete`, { method: "POST", body: "{}" });
              window.location.href = "/admin/administrators";
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Delete failed.");
            }
          }}>Delete account</button>
        ) : null}
      </div>
    </form>
  );
}

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/orders", { method: "POST", body: JSON.stringify({ clientId: form.get("clientId"), packageSlug: form.get("packageSlug"), title: form.get("title"), requirements: form.get("requirements") }) });
      setMessage("Order created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create order</h2>
        <input name="clientId" required placeholder="Client ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="packageSlug" required placeholder="Package slug" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="title" required placeholder="Title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="requirements" placeholder="Requirements" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create order</button>
      </form>
      <ResourceListPage title="Orders" endpoint="/api/admin/orders" detailBase="/admin/orders" columns={[{ key: "publicId", label: "Order" }, { key: "clientName", label: "Client" }, { key: "packageSnapshotName", label: "Package" }, { key: "lifecycleStage", label: "Stage", status: true }]} />
    </section>
  );
}

export function AdminTasksPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/tasks", { method: "POST", body: JSON.stringify({ orderId: form.get("orderId"), title: form.get("title"), description: form.get("description"), assignedEmployeeId: form.get("assignedEmployeeId") || undefined }) });
      setMessage("Task created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/tasks"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create task</h2>
        <input name="orderId" required placeholder="Order ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="title" required placeholder="Title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="description" placeholder="Description" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="assignedEmployeeId" placeholder="Employee record ID (optional)" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create task</button>
      </form>
      <ResourceListPage title="Tasks" endpoint="/api/admin/tasks" detailBase="/admin/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "clientName", label: "Client" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminTaskDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["admin-task", id], queryFn: () => api<{ row: any }>(`/api/admin/tasks/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/tasks/${id}`, { method: "POST", body: JSON.stringify({ status: form.get("status"), assignedEmployeeId: form.get("assignedEmployeeId") || null, priority: form.get("priority"), internalNotes: form.get("internalNotes") }) });
    setMessage("Task updated.");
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
      <form className="rounded-3xl bg-white p-6" onSubmit={save}>
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title}</h1>
        <div className="mt-3"><StatusBadge value={row.status} /></div>
        <p className="mt-3 text-sm">{row.description}</p>
        <Message text={message} />
        <select name="status" defaultValue={row.status} className="mt-4 w-full rounded-xl border px-3 py-2">
          {["submitted", "in_production", "review", "completed", "cancelled"].map((status) => <option key={status}>{status}</option>)}
        </select>
        <input name="assignedEmployeeId" defaultValue={row.assignedEmployeeId || ""} placeholder="Assigned employee ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <select name="priority" defaultValue={row.priority} className="mt-3 w-full rounded-xl border px-3 py-2">
          {["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}
        </select>
        <textarea name="internalNotes" defaultValue={row.internalNotes} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save task</button>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={comment}>
        <h2 className="font-semibold">Comments</h2>
        <textarea name="body" required className="mt-3 w-full rounded-xl border px-3 py-2" />
        <label className="mt-2 flex gap-2 text-sm"><input name="internal" type="checkbox" defaultChecked /> Internal note</label>
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Add comment</button>
        <ul className="mt-4 space-y-2 text-sm">{(row.comments || []).map((item: any) => <li key={item.id}>{item.body}</li>)}</ul>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("taskId", row.id);
        form.set("purpose", "task");
        try {
          await api("/api/admin/uploads", { method: "POST", body: form });
          setMessage("File uploaded.");
          await queryClient.invalidateQueries({ queryKey: ["admin-task", id] });
        } catch (error) {
          setMessage(error instanceof Error ? error.message : "Upload failed.");
        }
      }}>
        <h2 className="font-semibold">Upload task file</h2>
        <input name="file" type="file" required className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
        <ul className="mt-4 space-y-2 text-sm">{(row.attachments || []).filter((item: any) => !item.deletedAt).map((item: any) => <li key={item.id}><a className="text-[#163C6D]" href={`/api/files/${item.id}`}>{item.originalFilename}</a></li>)}</ul>
      </form>
    </section>
  );
}

export function AdminServicesPage() {
  return <ResourceListPage title="Services" endpoint="/api/admin/services" detailBase={`${workspaceBase()}/services`} idKey="slug" columns={[{ key: "slug", label: "Slug" }, { key: "name", label: "Name" }, { key: "publicationStatus", label: "Status", status: true }]} />;
}

export function AdminServiceDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["service", id], queryFn: () => api<{ row: any }>(`/api/admin/services/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/services/${id}`, { method: "POST", body: JSON.stringify({ name: form.get("name"), description: form.get("description"), publicationStatus: form.get("publicationStatus"), homepageVisible: form.get("homepageVisible") === "on" }) });
    setMessage("Service updated.");
    await queryClient.invalidateQueries({ queryKey: ["service", id] });
  }
  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={save}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.name}</h1>
      <Message text={message} />
      <input name="name" defaultValue={row.name} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <textarea name="description" defaultValue={row.description} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <select name="publicationStatus" defaultValue={row.publicationStatus} className="mt-3 w-full rounded-xl border px-3 py-2">
        <option value="draft">draft</option>
        <option value="published">published</option>
      </select>
      <label className="mt-3 flex gap-2 text-sm"><input name="homepageVisible" type="checkbox" defaultChecked={row.homepageVisible} /> Homepage visible</label>
      <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save service</button>
      <ul className="mt-6 space-y-2 text-sm">{(row.packages || []).map((pkg: any) => <li key={pkg.slug}><Link className="text-[#163C6D]" to={`${workspaceBase()}/packages/${pkg.slug}`}>{pkg.name}</Link></li>)}</ul>
    </form>
  );
}

export function AdminContractsPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/contracts", { method: "POST", body: JSON.stringify({ clientId: form.get("clientId"), title: form.get("title"), value: Number(form.get("value") || 0), notes: form.get("notes") }) });
      setMessage("Contract created.");
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/contracts"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Create failed.");
    }
  }
  return (
    <section className="space-y-6">
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Create contract</h2>
        <input name="clientId" required placeholder="Client ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="title" required placeholder="Title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="value" type="number" placeholder="Value" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="notes" placeholder="Notes" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Create contract</button>
      </form>
      <ResourceListPage title="Contracts" endpoint="/api/admin/contracts" detailBase={`${workspaceBase()}/contracts`} columns={[{ key: "publicId", label: "Contract" }, { key: "title", label: "Title" }, { key: "clientName", label: "Client" }, { key: "status", label: "Status", status: true }]} />
    </section>
  );
}

export function AdminContractDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["contract", id], queryFn: () => api<{ row: any }>(`/api/admin/contracts/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/contracts/${id}`, { method: "POST", body: JSON.stringify({ title: form.get("title"), status: form.get("status"), notes: form.get("notes"), value: Number(form.get("value") || 0) }) });
    setMessage("Contract updated.");
    await queryClient.invalidateQueries({ queryKey: ["contract", id] });
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/contracts/${id}/upload`, { method: "POST", body: form });
    setMessage("Contract file uploaded.");
    await queryClient.invalidateQueries({ queryKey: ["contract", id] });
  }
  return (
    <section className="space-y-6">
      <form className="rounded-3xl bg-white p-6" onSubmit={save}>
        <h1 className="text-3xl font-semibold text-[#163C6D]">{row.title}</h1>
        <Message text={message} />
        <input name="title" defaultValue={row.title} className="mt-4 w-full rounded-xl border px-3 py-2" />
        <select name="status" defaultValue={row.status} className="mt-3 w-full rounded-xl border px-3 py-2">
          {["draft", "active", "expired", "terminated"].map((status) => <option key={status}>{status}</option>)}
        </select>
        <input name="value" type="number" defaultValue={row.value} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <textarea name="notes" defaultValue={row.notes} className="mt-3 w-full rounded-xl border px-3 py-2" />
        <div className="mt-4 flex gap-2">
          <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Save contract</button>
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={async () => { await api(`/api/admin/contracts/${id}/archive`, { method: "POST", body: "{}" }); setMessage("Contract archived."); }}>Archive</button>
        </div>
      </form>
      <form className="rounded-3xl bg-white p-6" onSubmit={upload}>
        <h2 className="font-semibold">Upload contract file</h2>
        <input name="file" type="file" required className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
      </form>
    </section>
  );
}

export function AdminDeliverablesPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["admin-deliverables"], queryFn: () => api<{ rows: any[] }>("/api/admin/deliverables") });
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/deliverables", { method: "POST", body: form });
      setMessage("Deliverable uploaded.");
      await queryClient.invalidateQueries({ queryKey: ["admin-deliverables"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    }
  }
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={(query.error as Error).message} />;
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-semibold text-[#163C6D]">Deliverables</h1>
      <Message text={message} />
      <form className="rounded-3xl bg-white p-6" onSubmit={create}>
        <h2 className="font-semibold text-[#163C6D]">Upload deliverable</h2>
        <input name="orderId" required placeholder="Order ID" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="title" required placeholder="Title" className="mt-3 w-full rounded-xl border px-3 py-2" />
        <input name="file" type="file" className="mt-3 block" />
        <button className="mt-3 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Upload</button>
      </form>
      <ul className="space-y-3">
        {(query.data?.rows || []).map((row) => (
          <li key={row.publicId} className="flex items-center justify-between rounded-3xl bg-white p-5">
            <div>
              <p className="font-semibold">{row.title}</p>
              <StatusBadge value={row.releaseStatus} />
            </div>
            {row.releaseStatus !== "released" ? (
              <button className="rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white" onClick={async () => {
                await api(`/api/admin/deliverables/${row.publicId}/release`, { method: "POST", body: "{}" });
                await queryClient.invalidateQueries({ queryKey: ["admin-deliverables"] });
              }}>Release to client</button>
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
  const query = useQuery({ queryKey: ["payment", id], queryFn: () => api<{ row: any }>(`/api/admin/payments/${id}`), enabled: Boolean(id) });
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={(query.error as Error)?.message || "Not found."} />;
  const row = query.data.row;
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/admin/payments/${id}/record`, { method: "POST", body: JSON.stringify({ amountReceived: Number(form.get("amountReceived")), method: form.get("method"), reference: form.get("reference"), notes: form.get("notes") }) });
    setMessage("Manual payment recorded.");
    await queryClient.invalidateQueries({ queryKey: ["payment", id] });
  }
  return (
    <form className="rounded-3xl bg-white p-6" onSubmit={record}>
      <h1 className="text-3xl font-semibold text-[#163C6D]">{row.publicId}</h1>
      <p className="mt-2 text-sm">{row.client?.companyName} · ₹{row.amount} · received ₹{row.amountReceived}</p>
      <StatusBadge value={row.status} />
      <Message text={message} />
      <input name="amountReceived" type="number" defaultValue={row.amountReceived} className="mt-4 w-full rounded-xl border px-3 py-2" />
      <input name="method" defaultValue={row.method} placeholder="Method" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <input name="reference" defaultValue={row.reference} placeholder="Reference" className="mt-3 w-full rounded-xl border px-3 py-2" />
      <textarea name="notes" defaultValue={row.notes} className="mt-3 w-full rounded-xl border px-3 py-2" />
      <button className="mt-4 rounded-full bg-[#163C6D] px-4 py-2 text-sm text-white">Record payment</button>
    </form>
  );
}
