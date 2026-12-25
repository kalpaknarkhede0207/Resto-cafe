import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const expenseSchema = z.object({
  category: z.string().min(1).max(40),
  description: z.string().min(1).max(160),
  amount: z.number().positive(),
  mode: z.enum(["CASH", "UPI", "BANK"]).default("CASH"),
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid expense entry" }, { status: 400 });
  }

  const expense = await prisma.expense.create({ data: parsed.data });
  liveBus.emit("accounting:updated", { expenseId: expense.id });
  return NextResponse.json({ expense }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await prisma.expense.delete({ where: { id } });
  liveBus.emit("accounting:updated", { deletedExpenseId: id });
  return NextResponse.json({ ok: true });
}
