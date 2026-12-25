import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { birthdayDateFromDayMonth } from "@/lib/format";

const patchCustomerSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  phone: z.string().min(10).max(20).optional(),
  birthday: z.string().nullable().optional(),
  birthdayDay: z.number().int().min(1).max(31).nullable().optional(),
  birthdayMonth: z.number().int().min(1).max(12).nullable().optional(),
  notes: z.string().max(240).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid customer update" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
  if (parsed.data.phone !== undefined) data.phone = parsed.data.phone.replace(/\D/g, "");
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

  if (parsed.data.birthday !== undefined) {
    data.birthday = parsed.data.birthday ? new Date(parsed.data.birthday) : null;
  } else if (parsed.data.birthdayDay !== undefined || parsed.data.birthdayMonth !== undefined) {
    data.birthday = birthdayDateFromDayMonth(parsed.data.birthdayDay, parsed.data.birthdayMonth);
  }

  const updated = await prisma.customer.update({
    where: { id },
    data,
    include: { ledger: { orderBy: { createdAt: "desc" }, take: 20 } },
  });

  liveBus.emit("customer:updated", { id });
  return NextResponse.json({ customer: updated });
}
