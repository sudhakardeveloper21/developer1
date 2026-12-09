import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";

const schema = z.object({
  password: z.string().min(8),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });
  try {
    const supabase = createRouteHandlerClient(request, response);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Session expired. Request a new reset link." }, { status: 401 });
    }
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Could not update password." }, { status: 503 });
  }
}