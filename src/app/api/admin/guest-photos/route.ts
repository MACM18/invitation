import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/session";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getS3Storage } from "@/lib/s3-storage";

const RECOVERY_MS = 30 * 24 * 60 * 60 * 1000;

async function purgeExpiredPhotos(prisma: typeof import("@/lib/prisma").prisma) {
  const cutoff = new Date(Date.now() - RECOVERY_MS);
  const expired = await prisma.guestPhotoUpload.findMany({
    where: { deletedAt: { lte: cutoff } },
    orderBy: { deletedAt: "asc" },
    take: 100,
    select: { id: true, objectKey: true },
  });
  if (!expired.length) return;
  const storage = getS3Storage();
  for (const photo of expired) {
    if (!photo.objectKey.startsWith("wedding/guest-photo/")) continue;
    await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: photo.objectKey }));
    await prisma.guestPhotoUpload.deleteMany({ where: { id: photo.id, deletedAt: { lte: cutoff } } });
  }
}

export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to view guest photos." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not connected." }, { status: 503 });
  try {
    const { prisma } = await import("@/lib/prisma");
    try {
      await purgeExpiredPhotos(prisma);
    } catch (error) {
      console.error("Expired guest photos could not be purged.", error);
    }
    const view = new URL(request.url).searchParams.get("view");
    const photos = await prisma.guestPhotoUpload.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      where: view === "trash"
        ? { deletedAt: { not: null } }
        : view === "hidden"
          ? { deletedAt: null, hiddenAt: { not: null } }
          : { deletedAt: null },
      select: {
        id: true,
        originalName: true,
        contentType: true,
        fileSize: true,
        uploaderName: true,
        createdAt: true,
        hiddenAt: true,
        deletedAt: true,
        guestInvitation: { select: { guestName: true, phone: true } },
      },
    });
    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Guest photo list could not be loaded.", error);
    return NextResponse.json({ error: "Guest photos could not be loaded." }, { status: 503 });
  }
}
