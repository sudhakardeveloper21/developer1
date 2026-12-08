import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { addWorkingDaysFromIso, workingDaysBetween } from "@/lib/dates/working-days";
import { parseISO } from "date-fns";

function authorize(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

async function runJob(
  request: Request,
  job: string,
) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();

  switch (job) {
    case "demo-portal-profile": {
      const demoUserId = "573e5461-29f7-4948-b671-9cee32a5200d";
      const orgId = "11111111-1111-1111-1111-111111111111";
      const email = "portal.demo@contentclub.in";

      const { error: userErr } = await admin.from("users").upsert(
        {
          id: demoUserId,
          org_id: orgId,
          email,
          full_name: "Demo Portal Client",
          role: "client",
          is_active: true,
        },
        { onConflict: "id" },
      );
      if (userErr) {
        return NextResponse.json({ error: userErr.message, step: "users" }, { status: 500 });
      }

      const { data: existingClient } = await admin
        .from("clients")
        .select("id")
        .eq("user_id", demoUserId)
        .maybeSingle();

      if (!existingClient) {
        const { error: clientErr } = await admin.from("clients").insert({
          org_id: orgId,
          user_id: demoUserId,
          business_name: "Demo Bakery Co.",
          business_category: "Food & beverage",
          contact_name: "Demo Client",
          contact_email: email,
        });
        if (clientErr) {
          return NextResponse.json({ error: clientErr.message, step: "clients" }, { status: 500 });
        }
      }

      await admin.auth.admin.updateUserById(demoUserId, {
        password: "ContentClubDemo2025!",
        email_confirm: true,
      });

      return NextResponse.json({ ok: true, email, userId: demoUserId });
    }
    case "auto-approval": {
      const { data: orders } = await admin
        .from("orders")
        .select("id, org_id, delivered_at, revisions_used")
        .eq("stage", "delivered");

      for (const order of orders ?? []) {
        if (!order.delivered_at) continue;
        const { count: openRevisions } = await admin
          .from("revisions")
          .select("id", { count: "exact", head: true })
          .eq("order_id", order.id)
          .eq("status", "open");
        if ((openRevisions ?? 0) > 0) continue;

        const days = workingDaysBetween(
          parseISO(order.delivered_at),
          new Date(),
          { workingWeekdays: [1, 2, 3, 4, 5], holidays: [] },
        );
        if (days >= 5) {
          const { data: full } = await admin
            .from("orders")
            .select("client_id")
            .eq("id", order.id)
            .single();
          await admin
            .from("orders")
            .update({ stage: "approved", approved_at: new Date().toISOString() })
            .eq("id", order.id);
          if (full?.client_id) {
            await admin.from("upsell_opportunities").insert({
              org_id: order.org_id,
              client_id: full.client_id,
              order_id: order.id,
              follow_up_date: addWorkingDaysFromIso(
                new Date().toISOString().slice(0, 10),
                14,
              ),
            });
          }
        }
      }
      break;
    }
    case "brief-reminders": {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: stale } = await admin
        .from("orders")
        .select("id, org_id, client_id")
        .eq("stage", "paid")
        .in("payment_status", ["captured", "simulated"])
        .lt("created_at", cutoff);

      for (const o of stale ?? []) {
        const dedupe = `brief-reminder-24h-${o.id}`;
        await admin.from("notification_outbox").upsert(
          {
            org_id: o.org_id,
            channel: "email",
            recipient: o.client_id,
            template_key: "brief_reminder",
            dedupe_key: dedupe,
            payload: { order_id: o.id },
          },
          { onConflict: "org_id,dedupe_key", ignoreDuplicates: true },
        );
      }
      break;
    }
    case "overdue-orders": {
      const today = new Date().toISOString().slice(0, 10);
      await admin
        .from("orders")
        .update({ is_overdue: true })
        .lt("due_date", today)
        .neq("stage", "approved")
        .neq("stage", "delivered");
      break;
    }
    default:
      return NextResponse.json({ error: "Unknown job" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, job });
}

export async function GET(
  request: Request,
  ctx: { params: Promise<{ job: string }> },
) {
  const { job } = await ctx.params;
  return runJob(request, job);
}

export async function POST(
  request: Request,
  ctx: { params: Promise<{ job: string }> },
) {
  const { job } = await ctx.params;
  return runJob(request, job);
}