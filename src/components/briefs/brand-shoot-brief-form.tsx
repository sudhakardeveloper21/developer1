"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";

const schema = z.object({
  business_name: z.string().min(1),
  business_category: z.string().min(1),
  creative_impression: z.string().min(1),
  usage_platforms: z.string().min(1),
  voiceover_preference: z.string().min(1),
  reference_brands: z.string().optional(),
  asset_ownership_consent: z.literal(true),
  ai_content_consent: z.literal(true),
});

type FormValues = z.infer<typeof schema>;

export function BriefForm({
  orderId,
  initial,
}: {
  orderId: string;
  initial?: Record<string, unknown>;
}) {
  const [loading, setLoading] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      business_name: (initial?.business_name as string) ?? "",
      business_category: (initial?.business_category as string) ?? "",
      creative_impression: (initial?.creative_impression as string) ?? "",
      usage_platforms: (initial?.usage_platforms as string) ?? "",
      voiceover_preference: (initial?.voiceover_preference as string) ?? "",
      reference_brands: (initial?.reference_brands as string) ?? "",
      asset_ownership_consent: initial?.asset_ownership_consent ? true : undefined,
      ai_content_consent: initial?.ai_content_consent ? true : undefined,
    },
  });

  async function save(submit: boolean) {
    setLoading(true);
    const res = await fetch(`/api/orders/${orderId}/brief`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form.getValues(), submit }),
    });
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Could not save brief", description: await res.text() });
      return;
    }
    toast({ title: submit ? "Brief submitted" : "Draft saved" });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Brand shoot brief</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input placeholder="Business name" {...form.register("business_name")} />
        <Input placeholder="Business category" {...form.register("business_category")} />
        <textarea
          className="min-h-[80px] w-full rounded-md border border-brand-border p-3 text-sm"
          placeholder="Desired creative impression"
          {...form.register("creative_impression")}
        />
        <Input placeholder="Usage platforms" {...form.register("usage_platforms")} />
        <Input placeholder="Voice-over preference" {...form.register("voiceover_preference")} />
        <textarea
          className="min-h-[60px] w-full rounded-md border border-brand-border p-3 text-sm"
          placeholder="Reference brands"
          {...form.register("reference_brands")}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("asset_ownership_consent")} />
          Asset ownership consent
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("ai_content_consent")} />
          AI-generated content consent
        </label>
        <p className="text-xs text-brand-dark/60">
          Upload 3–10 product photos and logo via the deliverables uploader after saving draft.
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={() => save(false)}>
            Save draft
          </Button>
          <Button type="button" disabled={loading} onClick={form.handleSubmit(() => save(true))}>
            Submit brief
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}