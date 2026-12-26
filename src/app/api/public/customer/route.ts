import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit, PUBLIC_CUSTOMER_LOOKUP_RULE } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, PUBLIC_CUSTOMER_LOOKUP_RULE);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const phone = (searchParams.get("phone") ?? "").replace(/\D/g, "");
  if (phone.length < 10) {
    return NextResponse.json({ customer: null });
  }

  const customer = await prisma.customer.findFirst({
    where: { phone },
    select: { name: true, stamps: true, totalVisits: true },
  });

  return NextResponse.json(
    { customer },
    { headers: { "Cache-Control": "no-store" } }
  );
}
