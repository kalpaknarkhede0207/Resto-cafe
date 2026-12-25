import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const patchCallSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "RESOLVED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchCallSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.waiterCall.update({
    where: { id },
    data: {
      status: parsed.data.status,
      resolvedAt: parsed.data.status === "RESOLVED" ? new Date() : null,
    },
    include: { table: { select: { id: true, code: true, label: true } } },
  });

  liveBus.emit("waiter:updated", { id: updated.id, status: updated.status });
  return NextResponse.json({ call: updated });
}
