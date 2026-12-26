import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, setAdminSessionCookie } from "@/lib/auth";

const switchSchema = z.object({
  restaurantId: z.string().min(1),
});

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = switchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select an outlet" }, { status: 400 });
  }

  const outlet = await prisma.restaurantSettings.findUnique({
    where: { id: parsed.data.restaurantId },
    select: { id: true, slug: true, name: true },
  });
  if (!outlet) {
    return NextResponse.json({ error: "Outlet not found" }, { status: 404 });
  }

  const res = NextResponse.json({ ok: true, outlet });
  await setAdminSessionCookie(res, auth.session.email, outlet.id);
  return res;
}
