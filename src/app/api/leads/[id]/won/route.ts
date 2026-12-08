import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { markLeadWon } from "@/lib/services/leads";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const profile = await requireStaff();
  if (!hasPermission(profile.role, "leads.manage") && !hasPermission(profile.role, "*")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    const result = await markLeadWon(id, profile.orgId, profile.id);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed" },
      { status: 400 },
    );
  }
}