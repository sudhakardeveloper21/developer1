"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export function MarkLeadWonButton({ leadId }: { leadId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function onClick() {
    setLoading(true);
    const res = await fetch(`/api/leads/${leadId}/won`, { method: "POST" });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      toast({ title: "Could not mark won", description: data.error });
      return;
    }
    toast({ title: "Lead won", description: "Draft order created (awaiting payment)." });
    router.refresh();
  }

  return (
    <Button onClick={onClick} disabled={loading} className="w-full">
      Mark won → create draft order
    </Button>
  );
}