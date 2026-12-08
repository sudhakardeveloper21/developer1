/**
 * Creates a demo client portal login (email + password) and optional demo order.
 *
 * Usage (from project root):
 *   node scripts/seed-demo-portal-client.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const DEMO_EMAIL = process.env.DEMO_PORTAL_EMAIL ?? "portal.demo@contentclub.in";
const DEMO_PASSWORD = process.env.DEMO_PORTAL_PASSWORD ?? "ContentClubDemo2025!";
const ORG_ID = process.env.DEMO_ORG_ID ?? "11111111-1111-1111-1111-111111111111";
const PACKAGE_CODE = process.env.DEMO_PACKAGE_CODE ?? "spark";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

async function main() {
  let userId;
  const { data: listed } = await admin.auth.admin.listUsers({ perPage: 200 });
  const existing = listed?.users?.find((u) => u.email?.toLowerCase() === DEMO_EMAIL.toLowerCase());

  if (existing) {
    userId = existing.id;
    await admin.auth.admin.updateUserById(userId, { password: DEMO_PASSWORD, email_confirm: true });
    console.log("Updated existing auth user:", DEMO_EMAIL);
  } else {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (error || !created.user) {
      console.error("createUser failed:", error?.message);
      process.exit(1);
    }
    userId = created.user.id;
    console.log("Created auth user:", DEMO_EMAIL);
  }

  const { error: userErr } = await admin.from("users").upsert(
    {
      id: userId,
      org_id: ORG_ID,
      email: DEMO_EMAIL,
      full_name: "Demo Portal Client",
      role: "client",
      is_active: true,
    },
    { onConflict: "id" },
  );
  if (userErr) {
    console.error("users upsert failed:", userErr.message);
    console.error(
      "Run supabase/sql/06_demo_portal_client_profile.sql in the Supabase SQL Editor (user id:",
      userId,
      ")",
    );
    process.exit(1);
  }

  const { data: clientRow } = await admin
    .from("clients")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  let clientId = clientRow?.id;
  if (!clientId) {
    const { data: inserted, error } = await admin
      .from("clients")
      .insert({
        org_id: ORG_ID,
        user_id: userId,
        business_name: "Demo Bakery Co.",
        business_category: "Food & beverage",
        contact_name: "Demo Client",
        contact_email: DEMO_EMAIL,
      })
      .select("id")
      .single();
    if (error || !inserted) {
      console.error("clients insert failed:", error?.message);
      process.exit(1);
    }
    clientId = inserted.id;
    console.log("Created clients row:", clientId);
  }

  const { data: demoOrder, error: rpcErr } = await admin.rpc("create_demo_checkout_order", {
    p_org_id: ORG_ID,
    p_package_code: PACKAGE_CODE,
    p_client_id: clientId,
    p_extra_video: false,
  });

  if (rpcErr) {
    console.warn("Demo order skipped (run storage SQL or use website checkout):", rpcErr.message);
  } else {
    const row = Array.isArray(demoOrder) ? demoOrder[0] : demoOrder;
    console.log("Demo order:", row?.out_order_number ?? row);
  }

  console.log("\n--- Portal demo login ---");
  console.log("Email:   ", DEMO_EMAIL);
  console.log("Password:", DEMO_PASSWORD);
  console.log("Portal:  /portal/tasks");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});