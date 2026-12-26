import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { toNum } from "@/lib/money";

const ledgerSchema = z.object({
  type: z.enum(["PAYMENT", "DEBIT"]),
  amount: z.number().positive(),
  mode: z.enum(["CASH", "UPI", "ADJUSTMENT"]).default("UPI"),
  note: z.string().max(180).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = ledgerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ledger entry" }, { status: 400 });
  }

  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const currentDue = toNum(customer.udhaarDue);
  const nextDue =
    parsed.data.type === "PAYMENT"
      ? Math.max(0, Number((currentDue - parsed.data.amount).toFixed(2)))
      : Number((currentDue + parsed.data.amount).toFixed(2));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.udhaarLedger.create({
      data: {
        customerId: id,
        type: parsed.data.type,
        amount: parsed.data.amount,
        mode: parsed.data.mode,
        note: parsed.data.note || (parsed.data.type === "PAYMENT" ? "Udhaar repayment" : "Manual charge"),
      },
    });
    return tx.customer.update({
      where: { id },
      data: { udhaarDue: nextDue },
      include: { ledger: { orderBy: { createdAt: "desc" }, take: 20 } },
    });
  });

  liveBus.emit("customer:updated", { id });
  liveBus.emit("accounting:updated", { customerId: id });
  return NextResponse.json({ customer: updated });
}
