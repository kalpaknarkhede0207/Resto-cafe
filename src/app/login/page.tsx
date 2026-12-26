import { prisma } from "@/lib/prisma";
import { LoginClient } from "@/components/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const settings = await prisma.restaurantSettings.findUnique({
    where: { id: "default" },
    select: {
      name: true,
      tagline: true,
      monogram: true,
      accentPreset: true,
      adminEmail: true,
    },
  });

  const showDemoHints = process.env.NODE_ENV !== "production";

  return (
    <LoginClient
      brandName={settings?.name ?? "Restaurant OS"}
      tagline={settings?.tagline ?? "Unified Café & Restaurant Management"}
      monogram={settings?.monogram ?? "OS"}
      accentPreset={settings?.accentPreset ?? "terracotta"}
      defaultEmail={showDemoHints ? (settings?.adminEmail ?? "admin@restaurant.local") : ""}
      showDemoHints={showDemoHints}
    />
  );
}
