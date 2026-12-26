import { NextResponse } from "next/server";
import { generateQrDataUrl } from "@/lib/upi";
import { enforceRateLimit, PUBLIC_QR_RULE } from "@/lib/rate-limit";
import { isSafeQrPayload } from "@/lib/security";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, PUBLIC_QR_RULE);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const data = searchParams.get("data");
  const size = Math.min(480, Math.max(120, Number(searchParams.get("size")) || 260));
  if (!data || !isSafeQrPayload(data)) {
    return NextResponse.json({ error: "Invalid or unsafe QR data" }, { status: 400 });
  }
  const url = await generateQrDataUrl(data.trim(), size);
  return NextResponse.json(
    { dataUrl: url },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
