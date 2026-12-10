import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/session";
import { getS3Storage } from "@/lib/s3-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to view guest photos." }, { status: 401 });
  const { id } = await params;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not connected." }, { status: 503 });
  try {
    const { prisma } = await import("@/lib/prisma");
    const photo = await prisma.guestPhotoUpload.findUnique({ where: { id }, select: { objectKey: true, contentType: true, fileSize: true, originalName: true } });
    if (!photo || !photo.objectKey.startsWith("wedding/guest-photo/")) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    const storage = getS3Storage();
    const object = await storage.client.send(new GetObjectCommand({ Bucket: storage.bucket, Key: photo.objectKey }));
    if (!object.Body) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    const filename = encodeURIComponent(photo.originalName.replace(/[\r\n]/g, ""));
    return new Response(object.Body.transformToWebStream(), {
      headers: {
        "Content-Type": photo.contentType,
        "Content-Length": String(photo.fileSize),
        "Content-Disposition": `inline; filename*=UTF-8''${filename}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Guest photo could not be streamed.", error);
    return NextResponse.json({ error: "Photo could not be loaded." }, { status: 502 });
  }
}
