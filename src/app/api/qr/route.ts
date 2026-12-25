import { NextResponse } from "next/server";
import { generateQrDataUrl } from "@/lib/upi";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const data = searchParams.get("data");
  const size = Math.min(480, Math.max(120, Number(searchParams.get("size")) || 260));
  if (!data) {
    return NextResponse.json({ error: "Missing data param" }, { status: 400 });
  }
  const url = await generateQrDataUrl(data, size);
  return NextResponse.json({ dataUrl: url });
}
