import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { buildAccountingSummary } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("range");
  const range = raw === "7d" || raw === "30d" ? raw : "today";
  const accounting = await buildAccountingSummary(range);
  return NextResponse.json({ accounting });
}
