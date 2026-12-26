import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { getSessionSecret } from "./session-edge";

export const STAFF_COOKIE_NAME = "ros_staff_session";
const STAFF_TTL_SECONDS = 60 * 60 * 24 * 3; // 3 days

function getSecret(): string {
  return getSessionSecret();
}

function isSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export interface StaffSessionPayload {
  id: string;
  name: string;
  role: string;
  assignedTables: string;
  restaurantId: string;
  exp: number;
}

function sign(encoded: string): string {
  return crypto.createHmac("sha256", getSecret()).update(encoded).digest("hex");
}

export function createStaffToken(member: {
  id: string;
  name: string;
  role: string;
  assignedTables: string;
  restaurantId?: string;
}): string {
  const payload: StaffSessionPayload = {
    ...member,
    restaurantId: member.restaurantId || "default",
    exp: Math.floor(Date.now() / 1000) + STAFF_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyStaffToken(token: string | undefined | null): StaffSessionPayload | null {
  if (!token) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = sign(encoded);
  if (expected.length !== sig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as StaffSessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      ...payload,
      restaurantId: payload.restaurantId || "default",
    };
  } catch {
    return null;
  }
}

export async function getStaffSession(): Promise<StaffSessionPayload | null> {
  const store = await cookies();
  return verifyStaffToken(store.get(STAFF_COOKIE_NAME)?.value);
}

export function setStaffSessionCookie(
  response: NextResponse,
  member: { id: string; name: string; role: string; assignedTables: string; restaurantId?: string }
) {
  response.cookies.set({
    name: STAFF_COOKIE_NAME,
    value: createStaffToken(member),
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: STAFF_TTL_SECONDS,
  });
}

export function clearStaffSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: STAFF_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}
