"use client";

import { useCallback, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";

type PackageOption = { id: string; label: string };

export function AddTaskModal({
  open,
  onOpenChange,
  packages,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  packages: PackageOption[];
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [packageRef, setPackageRef] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [priority, setPriority] = useState("normal");
  const [referenceLinks, setReferenceLinks] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const reset = useCallback(() => {
    setTitle("");
    setPackageRef("");
    setCategory("");
    setDescription("");
    setDeliverables("");
    setDeliveryDate("");
    setPriority("normal");
    setReferenceLinks("");
    setFiles([]);
  }, []);

  function addFiles(list: FileList | File[]) {
    setFiles((prev) => [...prev, ...Array.from(list)]);
  }

  function onFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) addFiles(e.target.files);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast({ title: "Title required", description: "Add a name for your task." });
      return;
    }
    setSubmitting(true);
    try {
      const links = referenceLinks
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const res = await fetch("/api/portal/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          packageRef: packageRef || null,
          category: category || null,
          description: description || null,
          expectedDeliverables: deliverables || null,
          preferredDeliveryDate: deliveryDate || null,
          priority,
          referenceLinks: links,
        }),
      });
      const data = (await res.json()) as { taskId?: string; taskNumber?: string; error?: string };
      if (!res.ok || !data.taskId) {
        throw new Error(data.error ?? "Could not create task");
      }

      if (files.length) {
        const form = new FormData();
        form.append("taskId", data.taskId);
        files.forEach((f) => form.append("files", f));
        const up = await fetch("/api/portal/tasks/upload", { method: "POST", body: form });
        if (!up.ok) {
          toast({ title: "Task created", description: "Some attachments failed to upload." });
        }
      }

      toast({
        title: "Task submitted",
        description: `Your task ID is ${data.taskNumber}.`,
      });
      reset();
      onOpenChange(false);
      onCreated();
    } catch (err) {
      toast({
        title: "Submission failed",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add task</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          <Input placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <select
            className="h-10 w-full rounded-md border border-brand-border px-3 text-sm"
            value={packageRef}
            onChange={(e) => setPackageRef(e.target.value)}
          >
            <option value="">Select purchased service (optional)</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <Input placeholder="Task category" value={category} onChange={(e) => setCategory(e.target.value)} />
          <textarea
            className="min-h-[80px] w-full rounded-md border border-brand-border p-3 text-sm"
            placeholder="Task description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <textarea
            className="min-h-[60px] w-full rounded-md border border-brand-border p-3 text-sm"
            placeholder="Expected deliverables"
            value={deliverables}
            onChange={(e) => setDeliverables(e.target.value)}
          />
          <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
          <select
            className="h-10 w-full rounded-md border border-brand-border px-3 text-sm"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="normal">Normal priority</option>
            <option value="high">High priority</option>
            <option value="low">Low priority</option>
          </select>
          <textarea
            className="min-h-[60px] w-full rounded-md border border-brand-border p-3 text-sm"
            placeholder="Reference links (Google Drive, Sheets, one per line)"
            value={referenceLinks}
            onChange={(e) => setReferenceLinks(e.target.value)}
          />
          <div
            className="rounded-lg border border-dashed border-brand-border bg-brand-cream/50 p-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
          >
            <label className="cursor-pointer text-sm font-medium text-brand-navy">
              Attach files
              <input type="file" multiple className="hidden" onChange={onFilePick} />
            </label>
            <ul className="mt-2 space-y-1">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center justify-between text-xs">
                  <span className="truncate">{f.name}</span>
                  <button type="button" onClick={() => removeFile(i)} aria-label="Remove">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                "Submit Task"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}