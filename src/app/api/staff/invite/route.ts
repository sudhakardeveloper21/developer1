import { NextResponse } from "next/server";
import { z } from "zod";
import { createHmac, randomBytes } from "crypto";
import { requireStaff } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/constants/roles";

const schema = z.object({
  email: z.string().email(),
  role: z.enum([
    "super_admin",
    "studio_manager",
    "sales_executive",
    "account_manager",
    "producer",
    "quality_analyst",
  ]),
});

export async function POST(request: Request) {
  const profile = await requireStaff();
  if (!hasPermission(profile.role, "team.manage") && !hasPermission(profile.role, "*")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = createHmac("sha256", process.env.CRON_SECRET ?? "dev")
    .update(token)
    .digest("hex");

  const admin = createAdminClient();
  await admin.from("staff_invitations").upsert(
    {
      org_id: profile.orgId,
      email: parsed.data.email,
      role: parsed.data.role as AppRole,
      invited_by: profile.id,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
    },
    { onConflict: "org_id,email" },
  );

  await admin.from("notification_outbox").insert({
    org_id: profile.orgId,
    channel: "email",
    recipient: parsed.data.email,
    template_key: "staff_invite",
    payload: { invite_token: token },
  });

  return NextResponse.json({ ok: true });
}