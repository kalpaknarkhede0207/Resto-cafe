import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = (searchParams.get("phone") ?? "").replace(/\D/g, "");
  if (phone.length < 10) {
    return NextResponse.json({ customer: null });
  }

  const customer = await prisma.customer.findFirst({
    where: { phone },
    select: { name: true, stamps: true, totalVisits: true },
  });

  return NextResponse.json({ customer });
}
