import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") || "today";
  const mode = searchParams.get("mode") || "ALL";
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const now = new Date();
  let since: Date | undefined;
  if (range === "today") {
    since = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (range === "7d") {
    since = new Date(now.getTime() - 7 * 86400000);
  } else if (range === "30d") {
    since = new Date(now.getTime() - 30 * 86400000);
  }

  const orders = await prisma.order.findMany({
    where: {
      status: { in: ["DELIVERED", "COMPLETED"] },
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(mode !== "ALL"
        ? mode === "UDHAAR"
          ? { paymentStatus: "UDHAAR" }
          : { paymentMode: mode }
        : {}),
    },
    orderBy: [{ deliveredAt: "desc" }, { createdAt: "desc" }],
    take: 250,
    include: {
      items: true,
      table: { select: { id: true, code: true, label: true } },
      customer: {
        select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true },
      },
    },
  });

  const filtered = q
    ? orders.filter((o) => {
        const token = o.queueToken ? `q-${String(o.queueToken).padStart(2, "0")}` : "";
        return (
          token.includes(q) ||
          String(o.orderNumber).includes(q) ||
          (o.table?.code.toLowerCase().includes(q) ?? false) ||
          (o.guestName?.toLowerCase().includes(q) ?? false) ||
          (o.customer?.name.toLowerCase().includes(q) ?? false) ||
          (o.customer?.phone.includes(q) ?? false) ||
          o.items.some((i) => i.name.toLowerCase().includes(q))
        );
      })
    : orders;

  return NextResponse.json({
    orders: filtered.map((o) => ({
      ...o,
      queuedAt: o.queuedAt?.toISOString() ?? null,
      startedAt: o.startedAt?.toISOString() ?? null,
      deliveredAt: o.deliveredAt?.toISOString() ?? null,
      paymentVerifiedAt: o.paymentVerifiedAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      completedAt: o.completedAt?.toISOString() ?? null,
    })),
  });
}
