import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { escapeCsvCell } from "@/lib/format";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const orders = await prisma.order.findMany({
    where: { status: { not: "CANCELLED" } },
    orderBy: { createdAt: "desc" },
    include: { table: true, customer: true },
  });

  const headers = [
    "Order#",
    "KOT#",
    "Date",
    "Source",
    "Table",
    "Customer",
    "Status",
    "Subtotal",
    "Discount",
    "Tax",
    "Tip",
    "Total",
    "PaymentStatus",
    "PaymentMode",
    "CashPaid",
    "UpiPaid",
    "UdhaarAdded",
  ];

  const rows = orders.map((o) =>
    [
      o.orderNumber,
      o.kotNumber,
      o.createdAt.toISOString(),
      o.source,
      o.table?.code ?? "",
      o.customer?.name ?? o.guestName ?? "",
      o.status,
      o.subtotal,
      o.discountAmt,
      o.taxAmt,
      o.tipAmt,
      o.total,
      o.paymentStatus,
      o.paymentMode ?? "",
      o.cashPaid,
      o.upiPaid,
      o.udhaarAdded,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  const csv = [headers.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="restaurant-hisaab-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
