import { prisma } from "@/lib/prisma";
import { StaffPortalClient } from "@/components/staff/StaffPortalClient";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const settings = await prisma.restaurantSettings.findUnique({
    where: { id: "default" },
    select: { name: true, monogram: true, accentPreset: true },
  });

  return (
    <StaffPortalClient
      brandName={settings?.name ?? "Resto Café"}
      monogram={settings?.monogram ?? "RC"}
      accentPreset={settings?.accentPreset ?? "terracotta"}
      showDemoHints={process.env.NODE_ENV !== "production"}
    />
  );
}
