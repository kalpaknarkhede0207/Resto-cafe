import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifySecret } from "@/lib/auth";
import { setStaffSessionCookie } from "@/lib/staff-auth";
import { enforceRateLimit, STAFF_LOGIN_RULE } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/security";

const loginSchema = z.object({
  pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits"),
});

export async function POST(request: Request) {
  const originErr = assertSameOrigin(request);
  if (originErr) return originErr;
  const limited = await enforceRateLimit(request, STAFF_LOGIN_RULE);
  if (limited) return limited;

  const body = await request.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a 4-digit staff PIN" }, { status: 400 });
  }

  const members = await prisma.staffMember.findMany({ where: { isActive: true } });
  const match = members.find((m) => verifySecret(parsed.data.pin, m.pinHash));
  if (!match) {
    return NextResponse.json({ error: "Incorrect staff PIN" }, { status: 401 });
  }

  const res = NextResponse.json({
    ok: true,
    member: {
      id: match.id,
      name: match.name,
      role: match.role,
      assignedTables: match.assignedTables,
    },
  });
  setStaffSessionCookie(res, {
    id: match.id,
    name: match.name,
    role: match.role,
    assignedTables: match.assignedTables,
  });
  return res;
}
