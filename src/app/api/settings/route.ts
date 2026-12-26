import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSecret, requireAdmin } from "@/lib/auth";
import { serializeSettings } from "@/lib/dashboard-data";
import { liveBus } from "@/lib/events";

const settingsSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  tagline: z.string().max(100).optional(),
  monogram: z.string().min(1).max(5).optional(),
  logoUrl: z.string().max(300).nullable().optional(),
  accentPreset: z.enum(["terracotta", "forest", "espresso", "slate"]).optional(),
  currencySymbol: z.string().min(1).max(5).optional(),
  gstEnabled: z.boolean().optional(),
  gstPercent: z.number().min(0).max(28).optional(),
  gstin: z.string().max(24).nullable().optional(),
  upiId: z.string().min(3).max(80).optional(),
  upiPayeeName: z.string().min(1).max(80).optional(),
  thermalPaperWidth: z.enum(["58mm", "80mm"]).optional(),
  receiptFooter: z.string().max(200).optional(),
  prepWarnMinutes: z.number().int().min(1).max(120).optional(),
  prepUrgentMinutes: z.number().int().min(2).max(180).optional(),
  whatsappUdhaarTpl: z.string().min(5).max(500).optional(),
  whatsappBirthdayTpl: z.string().min(5).max(500).optional(),
  autoPromoteQueue: z.boolean().optional(),
  msgQueued: z.string().min(5).max(300).optional(),
  msgInProcess: z.string().min(5).max(300).optional(),
  msgDelivered: z.string().min(5).max(300).optional(),
  publicBaseUrl: z.string().max(240).nullable().optional(),
  googleReviewEnabled: z.boolean().optional(),
  googleReviewUrl: z.string().max(400).nullable().optional(),
  googleReviewMinStars: z.number().int().min(1).max(5).optional(),
  adminEmail: z.string().email().optional(),
  newPassword: z.string().min(6).max(80).optional(),
  newPin: z.string().regex(/^\d{4}$/).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const row = await prisma.restaurantSettings.findUnique({ where: { id: "default" } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ settings: serializeSettings(row) });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings input" }, { status: 400 });
  }

  const { newPassword, newPin, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };
  if (newPassword) {
    updateData.adminPasswordHash = hashSecret(newPassword);
  }
  if (newPin) {
    updateData.adminPinHash = hashSecret(newPin);
  }

  const updated = await prisma.restaurantSettings.update({
    where: { id: "default" },
    data: updateData,
  });

  const serialized = serializeSettings(updated);
  liveBus.emit("settings:updated", { name: serialized.name, accentPreset: serialized.accentPreset });
  return NextResponse.json({ settings: serialized });
}
