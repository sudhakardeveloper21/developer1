import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  path: z.string().min(1),
  expiresIn: z.number().max(604800).default(604800),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (!parsed.data.path.startsWith(`${user.id}/`) && !parsed.data.path.includes("/org/")) {
    return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
  }

  const { data, error } = await supabase.storage
    .from("private-uploads")
    .createSignedUrl(parsed.data.path, parsed.data.expiresIn);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ url: data.signedUrl });
}