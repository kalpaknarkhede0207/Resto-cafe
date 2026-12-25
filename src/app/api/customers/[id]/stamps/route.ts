import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const stampSchema = z.object({
  action: z.enum(["ADD", "REDEEM"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = stampSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid stamp action" }, { status: 400 });
  }

  const [customer, offer] = await Promise.all([
    prisma.customer.findUnique({ where: { id } }),
    prisma.offerConfig.findUnique({ where: { id: "default" } }),
  ]);

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const target = offer?.stampTarget ?? 5;
  const nextStamps =
    parsed.data.action === "ADD"
      ? customer.stamps + 1
      : Math.max(0, customer.stamps - target);

  const updated = await prisma.customer.update({
    where: { id },
    data: { stamps: nextStamps },
    include: { ledger: { orderBy: { createdAt: "desc" }, take: 20 } },
  });

  liveBus.emit("customer:updated", { id });
  return NextResponse.json({ customer: updated });
}
