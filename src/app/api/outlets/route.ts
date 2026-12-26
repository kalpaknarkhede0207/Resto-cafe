import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugifyOutletName } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const createOutletSchema = z.object({
  name: z.string().min(2).max(60),
  slug: z.string().min(2).max(40).optional(),
  tagline: z.string().max(100).optional(),
  upiId: z.string().min(3).max(80).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const outlets = await prisma.restaurantSettings.findMany({
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      monogram: true,
      tagline: true,
      accentPreset: true,
    },
  });

  return NextResponse.json({
    activeRestaurantId: auth.session.restaurantId || "default",
    outlets,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createOutletSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid outlet name" }, { status: 400 });
  }

  const slug = slugifyOutletName(parsed.data.slug || parsed.data.name);
  const existingSlug = await prisma.restaurantSettings.findUnique({ where: { slug } });
  if (existingSlug) {
    return NextResponse.json({ error: `Slug "${slug}" is already in use.` }, { status: 409 });
  }

  const source = await prisma.restaurantSettings.findUnique({ where: { id: "default" } });
  if (!source) {
    return NextResponse.json({ error: "Primary outlet not initialized" }, { status: 500 });
  }

  const initials = parsed.data.name
    .split(/\s+/)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 3) || "RC";

  const outlet = await prisma.$transaction(async (tx) => {
    const created = await tx.restaurantSettings.create({
      data: {
        id: slug,
        slug,
        name: parsed.data.name.trim(),
        tagline: parsed.data.tagline?.trim() || source.tagline,
        monogram: initials,
        accentPreset: source.accentPreset,
        currencySymbol: source.currencySymbol,
        locale: source.locale,
        gstEnabled: source.gstEnabled,
        gstPercent: source.gstPercent,
        upiId: parsed.data.upiId?.trim() || source.upiId,
        upiPayeeName: parsed.data.name.trim(),
        adminEmail: source.adminEmail,
        adminPasswordHash: source.adminPasswordHash,
        adminPinHash: source.adminPinHash,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        monogram: true,
        tagline: true,
        accentPreset: true,
      },
    });

    await tx.offerConfig.create({
      data: {
        id: created.id,
        restaurantId: created.id,
      },
    });

    // Starter tables so the new outlet is immediately usable
    await tx.floorTable.createMany({
      data: [
        { restaurantId: created.id, code: "T-01", label: "Table 1", seats: 4, zone: "Main Hall" },
        { restaurantId: created.id, code: "T-02", label: "Table 2", seats: 4, zone: "Main Hall" },
        { restaurantId: created.id, code: "T-03", label: "Table 3", seats: 2, zone: "Window" },
        { restaurantId: created.id, code: "T-04", label: "Table 4", seats: 6, zone: "Family" },
      ],
    });

    return created;
  });

  return NextResponse.json({ outlet }, { status: 201 });
}
