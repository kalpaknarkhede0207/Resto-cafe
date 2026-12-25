import { OrderTrackerClient } from "@/components/guest/OrderTrackerClient";

export const dynamic = "force-dynamic";

export default async function GuestOrderTrackerPage(context: {
  params: Promise<{ tableId: string; orderId: string }>;
}) {
  const { tableId, orderId } = await context.params;
  return (
    <OrderTrackerClient
      tableCode={decodeURIComponent(tableId)}
      orderId={orderId}
    />
  );
}
