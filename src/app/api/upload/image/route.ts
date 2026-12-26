import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  extFromContentType,
  isR2Configured,
  uploadImageToR2,
  validateImageMimeAndSize,
} from "@/lib/storage";

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const restaurantId = auth.session.restaurantId || "default";

  try {
    const contentType = request.headers.get("content-type") || "";
    let buffer: Buffer;
    let mime = "image/jpeg";
    let fallbackDataUrl: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Missing image file" }, { status: 400 });
      }
      mime = file.type || "image/jpeg";
      const validationErr = validateImageMimeAndSize(mime, file.size);
      if (validationErr) {
        return NextResponse.json({ error: validationErr }, { status: 400 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
      fallbackDataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    } else {
      const body = (await request.json().catch(() => null)) as { dataUrl?: string } | null;
      const dataUrl = body?.dataUrl?.trim();
      if (!dataUrl || !dataUrl.startsWith("data:image/")) {
        return NextResponse.json({ error: "Invalid image data" }, { status: 400 });
      }
      const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ error: "Unsupported data URL format" }, { status: 400 });
      }
      mime = match[1];
      buffer = Buffer.from(match[2], "base64");
      const validationErr = validateImageMimeAndSize(mime, buffer.byteLength);
      if (validationErr) {
        return NextResponse.json({ error: validationErr }, { status: 400 });
      }
      fallbackDataUrl = dataUrl;
    }

    if (!isR2Configured()) {
      return NextResponse.json({ url: fallbackDataUrl, storage: "inline" });
    }

    const ext = extFromContentType(mime);
    const key = `restaurants/${restaurantId}/menu/${crypto.randomUUID()}.${ext}`;
    const url = await uploadImageToR2({ buffer, contentType: mime, key });
    return NextResponse.json({ url, storage: "r2" });
  } catch (err) {
    console.error("Image upload error:", err);
    return NextResponse.json({ error: "Could not upload image" }, { status: 500 });
  }
}
