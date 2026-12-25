import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveBus } from "@/lib/events";
import { birthdayDateFromDayMonth } from "@/lib/format";

const birthdayClubSchema = z.object({
  name: z.string().max(80).optional(),
  phone: z.string().min(10).max(20),
  birthdayDay: z.number().int().min(1).max(31),
  birthdayMonth: z.number().int().min(1).max(12),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = birthdayClubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid phone and birthday" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const cleanPhone = parsed.data.phone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      return NextResponse.json({ error: "Please enter a 10-digit mobile number" }, { status: 400 });
    }
    const birthday = birthdayDateFromDayMonth(parsed.data.birthdayDay, parsed.data.birthdayMonth);

    const existing = await prisma.customer.findFirst({ where: { phone: cleanPhone } });
    const customer = existing
      ? await prisma.customer.update({
          where: { id: existing.id },
          data: {
            birthday,
            ...(parsed.data.name?.trim() ? { name: parsed.data.name.trim() } : {}),
          },
        })
      : await prisma.customer.create({
          data: {
            name: parsed.data.name?.trim() || order.guestName || `Guest ${cleanPhone.slice(-4)}`,
            phone: cleanPhone,
            birthday,
          },
        });

    if (!order.customerId) {
      await prisma.order.update({
        where: { id: order.id },
        data: { customerId: customer.id },
      });
    }

    liveBus.emit("customer:updated", { id: customer.id });
    return NextResponse.json({ ok: true, customerId: customer.id });
  } catch (err) {
    console.error("Birthday club error:", err);
    return NextResponse.json({ error: "Could not save birthday" }, { status: 500 });
  }
}
