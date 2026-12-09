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
import { CLIENT_DOMAIN_OPTIONS } from "@/lib/constants/client-domains";

export function AddClientDialog() {
  const [open, setOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [domain, setDomain] = useState<string>(CLIENT_DOMAIN_OPTIONS[0]);
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reset = useCallback(() => {
    setBusinessName("");
    setDomain(CLIENT_DOMAIN_OPTIONS[0]);
    setContactName("");
    setEmail("");
    setPhone("");
    setPassword("");
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm/clients", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          domain,
          contactName,
          email,
          phone: phone || undefined,
          password,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could not create client account",
          description: body.error ?? "Please try again.",
        });
        return;
      }
      toast({
        title: "Client account created",
        description: `${email} can sign in to the client portal.`,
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
        <Button size="sm">Register client</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Register client</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-brand-dark/70">
          Portal login + profile. The client can sign in and add tasks; you assign staff on each task.
        </p>
        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Business name</label>
            <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Domain / industry</label>
            <select
              className="w-full rounded-md border border-brand-border bg-white px-3 py-2 text-sm"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              required
            >
              {CLIENT_DOMAIN_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Contact name</label>
            <Input value={contactName} onChange={(e) => setContactName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Login email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-brand-dark/80">Phone (optional)</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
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
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create account"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}