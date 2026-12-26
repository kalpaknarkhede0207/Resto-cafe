import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CustomerBillClient } from "@/components/guest/CustomerBillClient";
import { toNum } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function CustomerBillPage(context: {
  params: Promise<{ tableId: string; orderId: string }>;
}) {
  const { tableId, orderId } = await context.params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        table: { select: { code: true, label: true } },
      },
    }),
    prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!order || !settings) {
    notFound();
  }

  return (
    <CustomerBillClient
      tableCode={decodeURIComponent(tableId)}
      order={{
        id: order.id,
        orderNumber: order.orderNumber,
        kotNumber: order.kotNumber,
        queueToken: order.queueToken,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMode: order.paymentMode,
        utrRef: order.utrRef,
        guestName: order.guestName,
        subtotal: toNum(order.subtotal),
        discountAmt: toNum(order.discountAmt),
        taxAmt: toNum(order.taxAmt),
        tipAmt: toNum(order.tipAmt),
        total: toNum(order.total),
        createdAt: order.createdAt.toISOString(),
        table: order.table,
        items: order.items.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          unitPrice: toNum(i.unitPrice),
          lineTotal: toNum(i.lineTotal),
        })),
      }}
      restaurant={{
        name: settings.name,
        tagline: settings.tagline,
        monogram: settings.monogram,
        currencySymbol: settings.currencySymbol,
        locale: settings.locale,
        gstEnabled: settings.gstEnabled,
        gstPercent: settings.gstPercent,
        gstin: settings.gstin,
        upiId: settings.upiId,
        receiptFooter: settings.receiptFooter,
      }}
    />
  );
}
