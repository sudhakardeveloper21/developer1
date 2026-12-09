"use client";

import { useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import type { StaffRoleCatalogEntry } from "@/lib/services/staff-role-catalog";

export function AddStaffDialog({
  roleOptions,
  canAssignSuperAdmin,
}: {
  roleOptions: StaffRoleCatalogEntry[];
  canAssignSuperAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleId, setRoleId] = useState(roleOptions[0]?.id ?? "");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const options = roleOptions.filter(
    (r) => canAssignSuperAdmin || r.appRole !== "super_admin",
  );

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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          fullName,
          roleId,
          password,
        }),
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
      setOpen(false);
      reset();
      window.location.reload();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">Register staff</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Register staff</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-brand-dark/70">
          Choose a role (developer, digital marketing, QA, etc.). Staff sign in with email + password — no public sign-up.
        </p>
        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Full name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Work email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Role</label>
            <select
              className="w-full rounded-md border border-brand-border bg-white px-3 py-2 text-sm"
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
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Register staff"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}