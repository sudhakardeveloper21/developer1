"use client";

import { useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import type { StaffRoleCatalogEntry } from "@/lib/services/staff-role-catalog";
import { STAFF_DEPARTMENT_OPTIONS } from "@/lib/constants/staff-departments";

function departmentOptions(catalog: StaffRoleCatalogEntry[]) {
  if (catalog.length > 0) return catalog;
  return STAFF_DEPARTMENT_OPTIONS.map((d) => ({
    id: d.id,
    label: d.label,
    appRole: d.appRole,
  }));
}

export function RegisterStaffForm({
  roleOptions,
  compact,
}: {
  roleOptions: StaffRoleCatalogEntry[];
  compact?: boolean;
}) {
  const options = departmentOptions(roleOptions);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleId, setRoleId] = useState(options[0]?.id ?? "");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reset = useCallback(() => {
    setEmail("");
    setFullName("");
    setRoleId(options[0]?.id ?? "");
    setPassword("");
  }, [options]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm/staff", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName, roleId, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could not create staff account",
          description: body.error ?? "Please try again.",
        });
        return;
      }
      toast({
        title: "Staff account created",
        description: `${email} can sign in with the password you set.`,
      });
      reset();
      window.location.reload();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      className={compact ? "space-y-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}
      onSubmit={onSubmit}
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-brand-dark/80">Full name</label>
        <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-brand-dark/80">Work email</label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-brand-dark/80">Department</label>
        <select
          className="h-10 w-full rounded-md border border-brand-border bg-white px-3 py-2 text-sm"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          required
        >
          {options.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-brand-dark/80">Temporary password</label>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
          autoComplete="new-password"
        />
      </div>
      <div className={compact ? "" : "flex items-end sm:col-span-2 lg:col-span-1"}>
        <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Register staff"}
        </Button>
      </div>
    </form>
  );
}