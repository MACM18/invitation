import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ photos: [] }, { headers: { "cache-control": "no-store" } });
  try {
    const { prisma } = await import("@/lib/prisma");
    const photos = await prisma.guestPhotoUpload.findMany({
      where: { hiddenAt: null, deletedAt: null },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, uploaderName: true, createdAt: true },
    });
    return NextResponse.json({ photos }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("Wedding album could not be loaded.", error);
    return NextResponse.json({ error: "The wedding album could not be loaded." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
