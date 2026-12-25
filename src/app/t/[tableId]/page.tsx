import { GuestMenuClient } from "@/components/guest/GuestMenuClient";

export const dynamic = "force-dynamic";

export default async function TableGuestPage(context: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await context.params;
  return <GuestMenuClient tableCode={decodeURIComponent(tableId)} />;
}
