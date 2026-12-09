"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { ROLE_LABELS } from "@/lib/constants/roles";
import type { AppRole } from "@/lib/constants/roles";
import type { StaffRoleCatalogEntry } from "@/lib/services/staff-role-catalog";
import { INTERNAL_ROLES } from "@/lib/constants/roles";
import { HIDDEN_STAFF_APP_ROLES } from "@/lib/permissions";

const PERMISSION_BUNDLE_OPTIONS: { value: AppRole; label: string }[] = INTERNAL_ROLES.filter(
  (r) => !HIDDEN_STAFF_APP_ROLES.includes(r) && r !== "super_admin",
).map((r) => ({
  value: r,
  label: ROLE_LABELS[r],
}));

function slugify(label: string) {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 48);
}

export function StaffRolesEditor({ initialRoles }: { initialRoles: StaffRoleCatalogEntry[] }) {
  const [roles, setRoles] = useState<StaffRoleCatalogEntry[]>(initialRoles);
  const [saving, setSaving] = useState(false);

  function updateRow(index: number, patch: Partial<StaffRoleCatalogEntry>) {
    setRoles((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRoles((prev) => [
      ...prev,
      {
        id: `role_${Date.now()}`,
        label: "New role",
        appRole: "producer",
        description: "",
      },
    ]);
  }

  function removeRow(index: number) {
    setRoles((prev) => prev.filter((_, i) => i !== index));
  }

  async function save() {
    setSaving(true);
    try {
      const normalized = roles.map((r) => ({
        ...r,
        id: r.id.trim() || slugify(r.label),
        label: r.label.trim(),
      }));
      const res = await fetch("/api/crm/roles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roles: normalized }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could not save roles",
          description: body.error ?? "Try again.",
        });
        return;
      }
      setRoles(body.roles ?? normalized);
      toast({ title: "Staff roles updated" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-brand-border bg-white p-4">
      <p className="text-sm text-brand-dark/70">
        Role names for Register staff (developer, digital marketing, QA, …). Manager / lead roles are not
        used — admin handles clients and assigns staff to tasks.
      </p>
      <div className="space-y-3">
        {roles.map((row, index) => (
          <div
            key={`${row.id}-${index}`}
            className="grid gap-2 rounded-md border border-brand-border/80 p-3 md:grid-cols-[1fr_1fr_1.2fr_auto]"
          >
            <div>
              <label className="mb-1 block text-xs text-brand-dark/60">Display name</label>
              <Input
                value={row.label}
                onChange={(e) => {
                  const label = e.target.value;
                  updateRow(index, {
                    label,
                    id: row.id.startsWith("role_") ? slugify(label) || row.id : row.id,
                  });
                }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-brand-dark/60">Permission bundle</label>
              <select
                className="w-full rounded-md border border-brand-border bg-white px-3 py-2 text-sm"
                value={row.appRole}
                onChange={(e) => updateRow(index, { appRole: e.target.value as AppRole })}
              >
                {PERMISSION_BUNDLE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-brand-dark/60">Description (optional)</label>
              <Input
                value={row.description ?? ""}
                onChange={(e) => updateRow(index, { description: e.target.value })}
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => removeRow(index)}
                disabled={roles.length <= 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <section className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus className="mr-1 h-4 w-4" />
          Add role
        </Button>
        <Button type="button" size="sm" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save roles"}
        </Button>
      </section>
    </div>
  );
}