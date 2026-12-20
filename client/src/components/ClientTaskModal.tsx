import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiUpload } from "../api";
import { Button, Field, Input, MultiFileUploader, SearchSelect, Select, Textarea } from "./ui";
import { FormModal } from "./FormModal";

export function ClientTaskModal({
  open,
  orders,
  defaultOrderId,
  onClose,
  onCreated,
}: {
  open: boolean;
  orders: Array<{ publicId: string; title?: string; lifecycleStage?: string; orderStatus?: string }>;
  defaultOrderId?: string;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | undefined>();
  const eligible = useMemo(
    () => orders.filter((row) => row.lifecycleStage !== "cancelled" && row.orderStatus !== "cancelled"),
    [orders],
  );
  const options = eligible.map((row) => ({ value: row.publicId, label: `${row.publicId} · ${row.title || "Untitled order"}`, hint: row.title || "" }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    files.forEach((file) => form.append("files", file));
    setProgress(0);
    try {
      await apiUpload("/api/client/tasks", form, setProgress);
      setFiles([]);
      setProgress(undefined);
      await onCreated();
    } catch (error) {
      setProgress(undefined);
      throw error;
    }
  }

  if (!eligible.length) {
    return (
      <FormModal open={open} title="Add task" onClose={onClose} onSubmit={async () => onClose()} submitLabel="Close">
        <p className="text-sm text-[#475569]">Create an order before adding a task. Tasks must belong to one of your orders.</p>
        <Link className="inline-flex text-sm font-medium text-[#163C6D]" to="/client/orders">Add Order</Link>
      </FormModal>
    );
  }

  return (
    <FormModal open={open} title="Add task" size="complex" onClose={onClose} onSubmit={submit} submitLabel="Submit task">
      <SearchSelect name="orderId" label="Select Order" required options={options} value={defaultOrderId} placeholder="Search orders" />
      <Field label="Task title" required><Input name="title" required placeholder="Task title" /></Field>
      <Field label="Task Description or Requirements" required><Textarea name="description" required placeholder="Describe the work required" /></Field>
      <Field label="Priority">
        <Select name="priority" defaultValue="medium">
          {["low", "medium", "high"].map((priority) => <option key={priority}>{priority}</option>)}
        </Select>
      </Field>
      <Field label="Expected delivery date"><Input name="expectedDeliveryDate" type="date" /></Field>
      <Field label="Reference links"><Textarea name="referenceLinks" placeholder="https://" /></Field>
      <MultiFileUploader files={files} onChange={setFiles} progress={progress} />
    </FormModal>
  );
}

export function AddTaskButton({ onClick }: { onClick: () => void }) {
  return <Button onClick={onClick}>Add Task</Button>;
}
