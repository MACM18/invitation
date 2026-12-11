import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { mediaPath } from "@/lib/media";
import { getS3Storage } from "@/lib/s3-storage";
import { getUploadImageType, matchesUploadImageSignature } from "@/lib/upload-image-type";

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
  if (!process.env.S3_ENDPOINT || !process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
    return NextResponse.json({ error: "S3-compatible media storage is not configured." }, { status: 503 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const type = form?.get("type");
  if (type !== "audio" && type !== "image" && type !== "video") return NextResponse.json({ error: "Choose a supported media type." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  const imageType = type === "image" ? getUploadImageType(file.type) : undefined;
  const extension = type === "video" ? (file.type === "video/mp4" ? "mp4" : undefined) : type === "audio" ? audioTypes[file.type] : imageType?.extension;
  if (!extension) return NextResponse.json({ error: type === "video" ? "Choose an H.264 MP4 video." : type === "audio" ? "Choose an MP3, M4A, OGG, WAV, or AAC audio file." : "Choose a JPG, PNG, or WebP photo. It is optimized before upload." }, { status: 400 });
  const maxBytes = type === "video" ? 15 * 1024 * 1024 : type === "audio" ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) return NextResponse.json({ error: "This file is empty or larger than the upload limit." }, { status: 413 });

  if (type === "video") {
    const header = Buffer.from(await file.slice(0, 12).arrayBuffer());
    if (header.length < 12 || header.toString("ascii", 4, 8) !== "ftyp") {
      return NextResponse.json({ error: "This file is not an MP4 container. Export an H.264 MP4 and try again." }, { status: 400 });
    }
  }
  if (type === "image") {
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!matchesUploadImageSignature(file.type, header)) {
      return NextResponse.json({ error: "Photo preparation did not produce a valid JPEG, PNG, or WebP image." }, { status: 400 });
    }
  }

  try {
    const { client, bucket } = getS3Storage();
    const key = "wedding/" + type + "/" + randomUUID() + "." + extension;
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }));
    return NextResponse.json({ objectKey: key, mediaPath: mediaPath(key) });
  } catch (error) {
    console.error("S3-compatible upload failed.", error);
    return NextResponse.json({ error: "The file could not be uploaded. Check storage credentials and bucket access." }, { status: 502 });
  }
}
