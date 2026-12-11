import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { getS3Storage } from "@/lib/s3-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  try {
    const { id } = await context.params;
    const { prisma } = await import("@/lib/prisma");
    const photo = await prisma.guestPhotoUpload.findFirst({
      where: { id, hiddenAt: null, deletedAt: null },
      select: { objectKey: true, contentType: true, fileSize: true, originalName: true },
    });
    if (!photo || !photo.objectKey.startsWith("wedding/guest-photo/") || !["image/jpeg", "image/png", "image/webp"].includes(photo.contentType)) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }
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
    console.error("Wedding album photo could not be streamed.", error);
    return NextResponse.json({ error: "Photo could not be loaded." }, { status: 502 });
  }
}
