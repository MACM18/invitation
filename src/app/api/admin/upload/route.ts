import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
const audioTypes: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/aac": "aac",
};

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to upload media." }, { status: 401 });
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const publicBase = process.env.S3_PUBLIC_BASE_URL;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !publicBase || !accessKeyId || !secretAccessKey) {
    return NextResponse.json({ error: "S3-compatible media storage is not configured." }, { status: 503 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const type = form?.get("type") === "audio" ? "audio" : "image";
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  const extension = (type === "audio" ? audioTypes : imageTypes)[file.type];
  if (!extension) return NextResponse.json({ error: type === "audio" ? "Choose an MP3, M4A, OGG, WAV, or AAC audio file." : "Choose a JPG, PNG, WebP, or AVIF image." }, { status: 400 });
  const maxBytes = type === "audio" ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) return NextResponse.json({ error: "This file is empty or larger than the upload limit." }, { status: 413 });

  try {
    const client = new S3Client({
      endpoint,
      region: process.env.S3_REGION || "auto",
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    const key = "wedding/" + type + "/" + randomUUID() + "." + extension;
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }));
    const base = publicBase.endsWith("/") ? publicBase : publicBase + "/";
    return NextResponse.json({ url: new URL(key, base).toString(), key });
  } catch (error) {
    console.error("S3-compatible upload failed.", error);
    return NextResponse.json({ error: "The file could not be uploaded. Check storage credentials and bucket access." }, { status: 502 });
  }
}
