import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setAdminSessionCookie, verifySecret } from "@/lib/auth";
import { ADMIN_LOGIN_RULE, enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/security";

const loginSchema = z.union([
  z.object({
    mode: z.literal("pin"),
    pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits"),
  }),
  z.object({
    mode: z.literal("password"),
    email: z.string().email(),
    password: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  const originErr = assertSameOrigin(request);
  if (originErr) return originErr;
  const limited = await enforceRateLimit(request, ADMIN_LOGIN_RULE);
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter valid credentials." },
        { status: 400 }
      );
    }

    const settings = await prisma.restaurantSettings.findUnique({
      where: { id: "default" },
    });
    if (!settings) {
      return NextResponse.json(
        { error: "Restaurant settings not initialized." },
        { status: 500 }
      );
    }

    if (parsed.data.mode === "pin") {
      if (!verifySecret(parsed.data.pin, settings.adminPinHash)) {
        return NextResponse.json({ error: "Incorrect 4-digit PIN." }, { status: 401 });
      }
    } else {
      const emailMatch =
        parsed.data.email.trim().toLowerCase() === settings.adminEmail.trim().toLowerCase();
      const passwordMatch = verifySecret(parsed.data.password, settings.adminPasswordHash);
      if (!emailMatch || !passwordMatch) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
    }

    const res = NextResponse.json({ ok: true, email: settings.adminEmail });
    await setAdminSessionCookie(res, settings.adminEmail);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
