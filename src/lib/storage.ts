import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET &&
      process.env.R2_PUBLIC_BASE_URL
  );
}

let cachedClient: S3Client | null = null;

function getR2Client(): S3Client {
  if (cachedClient) return cachedClient;
  const accountId = process.env.R2_ACCOUNT_ID!.trim();
  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
  return cachedClient;
}

export function validateImageMimeAndSize(contentType: string, byteLength: number): string | null {
  if (!ALLOWED_MIME_TYPES.has(contentType.toLowerCase())) {
    return "Only JPEG, PNG, or WebP images are allowed.";
  }
  if (byteLength <= 0 || byteLength > MAX_IMAGE_BYTES) {
    return "Image size must be under 5 MB.";
  }
  return null;
}

export function extFromContentType(contentType: string): string {
  const lower = contentType.toLowerCase();
  if (lower === "image/png") return "png";
  if (lower === "image/webp") return "webp";
  return "jpg";
}

export async function uploadImageToR2(params: {
  buffer: Buffer;
  contentType: string;
  key: string;
}): Promise<string> {
  const bucket = process.env.R2_BUCKET!.trim();
  const baseUrl = process.env.R2_PUBLIC_BASE_URL!.trim().replace(/\/+$/, "");

  await getR2Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.buffer,
      ContentType: params.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return `${baseUrl}/${params.key}`;
}
