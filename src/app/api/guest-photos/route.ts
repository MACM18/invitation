import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getS3Storage } from "@/lib/s3-storage";
import { GUEST_PHOTO_COOKIE, verifyGuestPhotoSession } from "@/lib/guest-photo-session";
import { isSameOrigin } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const imageTypes: Record<string, { extension: string; matches: (bytes: Buffer) => boolean }> = {
  "image/jpeg": { extension: "jpg", matches: (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: "png", matches: (bytes) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: "webp", matches: (bytes) => bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  "image/avif": { extension: "avif", matches: (bytes) => bytes.length >= 12 && bytes.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(bytes.toString("ascii", 8, 12)) },
};
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOADS_PER_INVITATION = 50;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_FILE_BYTES + 256 * 1024) return NextResponse.json({ error: "Each photo must be smaller than 10 MB." }, { status: 413 });
  const cookieStore = await cookies();
  const session = verifyGuestPhotoSession(cookieStore.get(GUEST_PHOTO_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "Open your personal invitation link before sharing photos." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a photo to upload." }, { status: 400 });
  const imageType = imageTypes[file.type];
  if (!imageType) return NextResponse.json({ error: "Choose a JPG, PNG, WebP, or AVIF photo." }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "Each photo must be smaller than 10 MB." }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!imageType.matches(bytes.subarray(0, 16))) return NextResponse.json({ error: "The photo file could not be verified. Choose a valid image." }, { status: 400 });
  if (!process.env.DATABASE_URL || !process.env.S3_ENDPOINT || !process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
    return NextResponse.json({ error: "Photo sharing is not available yet." }, { status: 503 });
  }

  let objectKey: string | null = null;
  try {
    const { prisma } = await import("@/lib/prisma");
    const guest = await prisma.guestInvitation.findUnique({ where: { id: session.guestInvitationId }, select: { id: true, active: true } });
    if (!guest?.active) return NextResponse.json({ error: "This invitation link is no longer active." }, { status: 403 });
    const uploadCount = await prisma.guestPhotoUpload.count({ where: { guestInvitationId: guest.id } });
    if (uploadCount >= MAX_UPLOADS_PER_INVITATION) return NextResponse.json({ error: "This invitation has reached its photo sharing limit." }, { status: 429 });

    const storage = getS3Storage();
    objectKey = `wedding/guest-photo/${randomUUID()}.${imageType.extension}`;
    await storage.client.send(new PutObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey,
      Body: bytes,
      ContentType: file.type,
      CacheControl: "private, no-store",
    }));
    const originalName = file.name.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180) || `photo.${imageType.extension}`;
    const uploaderName = form?.get("uploaderName");
    const cleanUploaderName = typeof uploaderName === "string" ? uploaderName.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80) || null : null;
    const upload = await prisma.guestPhotoUpload.create({ data: {
      guestInvitationId: guest.id,
      uploaderName: cleanUploaderName,
      objectKey,
      originalName,
      contentType: file.type,
      fileSize: file.size,
      visitorSessionHash: session.visitorSessionHash,
    }, select: { id: true, originalName: true, fileSize: true, createdAt: true } });
    return NextResponse.json({ ok: true, photo: upload });
  } catch (error) {
    if (objectKey) {
      try {
        const storage = getS3Storage();
        await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: objectKey }));
      } catch { /* Keep the original upload failure as the response. */ }
    }
    console.error("Guest photo upload failed.", error);
    return NextResponse.json({ error: "The photo could not be saved. Please try again." }, { status: 502 });
  }
}
