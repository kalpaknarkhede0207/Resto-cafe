import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const createCustomerSchema = z.object({
  name: z.string().min(1).max(80),
  phone: z.string().min(10).max(20),
  birthday: z.string().optional().nullable(),
  notes: z.string().max(240).optional().nullable(),
  openingUdhaar: z.number().min(0).optional().default(0),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const customers = await prisma.customer.findMany({
    orderBy: [{ udhaarDue: "desc" }, { name: "asc" }],
    include: { ledger: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  return NextResponse.json({ customers });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid customer info" }, { status: 400 });
    }
    const cleanPhone = parsed.data.phone.replace(/\D/g, "");
    const customer = await prisma.customer.create({
      data: {
        name: parsed.data.name.trim(),
        phone: cleanPhone,
        birthday: parsed.data.birthday ? new Date(parsed.data.birthday) : null,
        notes: parsed.data.notes || null,
        udhaarDue: parsed.data.openingUdhaar,
      },
      include: { ledger: true },
    });
    if (parsed.data.openingUdhaar > 0) {
      await prisma.udhaarLedger.create({
        data: {
          customerId: customer.id,
          type: "DEBIT",
          amount: parsed.data.openingUdhaar,
          mode: "OPENING",
          note: "Opening balance",
        },
      });
    }
    liveBus.emit("customer:updated", { id: customer.id });
    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    console.error("Create customer error:", err);
    return NextResponse.json({ error: "Phone number already exists" }, { status: 409 });
  }
}
