import { FormEvent, ReactNode, useState } from "react";
import { useUnsaved } from "../hooks/useUnsaved";
import { Button, Modal } from "./ui";

export function FormModal({
  open,
  title,
  description,
  onClose,
  onSubmit,
  submitLabel = "Save",
  size = "standard",
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void> | void;
  submitLabel?: string;
  size?: "small" | "standard" | "complex";
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  useUnsaved(open && dirty);

  function requestClose() {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setDirty(false);
    setError("");
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(event);
      setDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={title} description={description} onClose={requestClose} size={size} footer={
      <>
        <Button type="button" variant="secondary" onClick={requestClose}>Cancel</Button>
        <Button type="submit" form="popup-form" disabled={busy}>{busy ? "Saving..." : submitLabel}</Button>
      </>
    }>
      <form id="popup-form" className="space-y-3" onSubmit={submit} onChange={() => setDirty(true)}>
        {error ? <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-[#DC2626]">{error}</p> : null}
        {children}
      </form>
    </Modal>
  );
}
