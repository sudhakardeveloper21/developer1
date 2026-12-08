import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { transitionOrderStage } from "@/lib/services/orders";
import { ORDER_STAGES } from "@/lib/orders/transitions";

const schema = z.object({
  to: z.enum(ORDER_STAGES),
  producerId: z.string().uuid().optional(),
  qaId: z.string().uuid().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const profile = await requireStaff();
  const { id } = await params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await transitionOrderStage(id, profile.orgId, parsed.data.to, profile.id, {
      producerId: parsed.data.producerId,
      qaId: parsed.data.qaId,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Transition failed" },
      { status: 400 },
    );
  }
}