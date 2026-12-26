import { prisma } from "./prisma";

export const DEFAULT_RESTAURANT_ID = "default";

export function slugifyOutletName(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "outlet"
  );
}

/**
 * Resolves an outlet/tenant by slug or id, defaulting to the primary "default" outlet
 * so legacy /t/[tableId] QR codes continue to work seamlessly.
 */
export async function resolveTenantBySlugOrId(slugOrId?: string | null) {
  const key = slugOrId?.trim().toLowerCase();
  if (!key || key === DEFAULT_RESTAURANT_ID) {
    return prisma.restaurantSettings.findUnique({ where: { id: DEFAULT_RESTAURANT_ID } });
  }
  const bySlug = await prisma.restaurantSettings.findUnique({ where: { slug: key } });
  if (bySlug) return bySlug;
  return prisma.restaurantSettings.findUnique({ where: { id: key } });
}
