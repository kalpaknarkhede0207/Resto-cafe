import { notFound } from "next/navigation";
import { resolveTenantBySlugOrId } from "@/lib/tenant";
import { GuestMenuClient } from "@/components/guest/GuestMenuClient";

export const dynamic = "force-dynamic";

export default async function TenantTableMenuPage(context: {
  params: Promise<{ slug: string; tableCode: string }>;
}) {
  const { slug, tableCode } = await context.params;
  const outlet = await resolveTenantBySlugOrId(slug);
  if (!outlet) {
    notFound();
  }
  return <GuestMenuClient tableCode={decodeURIComponent(tableCode)} />;
}
