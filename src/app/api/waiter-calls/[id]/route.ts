import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { getStaffSession } from "@/lib/staff-auth";
import { liveBus } from "@/lib/events";
import { assertSameOrigin } from "@/lib/security";

const patchCallSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "RESOLVED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = assertSameOrigin(request);
  if (originErr) return originErr;

  const [admin, staff] = await Promise.all([getAdminSession(), getStaffSession()]);
  if (!admin && !staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchCallSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const claimName = staff?.name ?? (admin ? "Owner" : null);
  const claimId = staff?.id ?? null;

  const existing = await prisma.waiterCall.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Waiter call not found" }, { status: 404 });
  }

  const now = new Date();
  const updated = await prisma.waiterCall.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.status === "ACKNOWLEDGED" && claimName
        ? {
            claimedById: claimId,
            claimedByName: claimName,
            acknowledgedAt: existing.acknowledgedAt ?? now,
          }
        : {}),
      ...(parsed.data.status === "RESOLVED"
        ? {
            acknowledgedAt: existing.acknowledgedAt ?? now,
            resolvedAt: now,
          }
        : {}),
    },
    include: { table: { select: { id: true, code: true, label: true } } },
  });

  liveBus.emit("waiter:updated", {
    id: updated.id,
    status: updated.status,
    claimedByName: updated.claimedByName,
  });
  return NextResponse.json({ call: updated });
}
