import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const DEMO_EMAIL = "portal.demo@contentclub.in";
const ORG_ID = "11111111-1111-1111-1111-111111111111";

function isDemoPortalEmail(email: string | undefined | null): boolean {
  return (email ?? "").trim().toLowerCase() === DEMO_EMAIL;
}

/** Links Auth user to public.users + clients for the fixed demo portal account. */
export async function ensureDemoPortalProfile(
  authUserId: string,
  email: string,
): Promise<boolean> {
  if (!isDemoPortalEmail(email)) {
    return false;
  }

  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("link_demo_portal_profile");
  if (!rpcError) {
    return true;
  }

  try {
    const admin = createAdminClient();
    const { error: userErr } = await admin.from("users").upsert(
      {
        id: authUserId,
        org_id: ORG_ID,
        email: DEMO_EMAIL,
        full_name: "Demo Portal Client",
        role: "client",
        is_active: true,
      },
      { onConflict: "id" },
    );
    if (userErr) {
      console.error("ensureDemoPortalProfile users:", userErr.message);
      return false;
    }

    const { data: existingClient } = await admin
      .from("clients")
      .select("id")
      .eq("user_id", authUserId)
      .maybeSingle();

    if (!existingClient) {
      const { error: clientErr } = await admin.from("clients").insert({
        org_id: ORG_ID,
        user_id: authUserId,
        business_name: "Demo Bakery Co.",
        business_category: "Food & beverage",
        contact_name: "Demo Client",
        contact_email: DEMO_EMAIL,
      });
      if (clientErr) {
        console.error("ensureDemoPortalProfile clients:", clientErr.message);
      }
    }
    return true;
  } catch {
    return false;
  }
}