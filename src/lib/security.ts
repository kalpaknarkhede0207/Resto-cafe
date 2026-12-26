import { NextResponse } from "next/server";

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function sanitizeFilenameSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "receipt";
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Verifies cookie-authenticated mutations originate from the same host (CSRF protection).
 * Allows requests with no Origin header unless Sec-Fetch-Site explicitly signals cross-site.
 */
export function assertSameOrigin(request: Request): NextResponse | null {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  const expectedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();

  if (!expectedHost) return null;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (originHost !== expectedHost) {
      return NextResponse.json({ error: "Origin mismatch" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid Origin header" }, { status: 403 });
  }

  return null;
}

export function isSafeQrPayload(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
    return false;
  }
  if (
    lower.startsWith("upi://") ||
    lower.startsWith("https://") ||
    lower.startsWith("http://")
  ) {
    return true;
  }
  // Allow short plain tokens (e.g. table codes or order references)
  return /^[a-zA-Z0-9._:/?&=#%+\- ]{1,160}$/.test(trimmed);
}
