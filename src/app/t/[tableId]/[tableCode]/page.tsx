import { notFound } from "next/navigation";
import { resolveTenantBySlugOrId } from "@/lib/tenant";
import { GuestMenuClient } from "@/components/guest/GuestMenuClient";

export const dynamic = "force-dynamic";

export default async function TenantTableMenuPage(context: {
  params: Promise<{ tableId: string; tableCode: string }>;
}) {
  // First segment is named `tableId` to satisfy Next.js App Router dynamic segment consistency
  // alongside /t/[tableId]/page.tsx; here it represents the outlet slug (e.g. /t/bandra/T-01).
  const { tableId: slug, tableCode } = await context.params;
  const outlet = await resolveTenantBySlugOrId(slug);
  if (!outlet) {
    notFound();
  }
  return <GuestMenuClient tableCode={decodeURIComponent(tableCode)} />;
}
