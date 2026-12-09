"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { StaffRoleCatalogEntry } from "@/lib/services/staff-role-catalog";
import { RegisterStaffForm } from "@/components/crm/register-staff-form";
import { useState } from "react";

export function AddStaffDialog({ roleOptions }: { roleOptions: StaffRoleCatalogEntry[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Register in popup
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Register staff</DialogTitle>
        </DialogHeader>
        <RegisterStaffForm roleOptions={roleOptions} compact />
      </DialogContent>
    </Dialog>
  );
}