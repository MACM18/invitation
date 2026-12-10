import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/session";

export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to view guest photos." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not connected." }, { status: 503 });
  try {
    const { prisma } = await import("@/lib/prisma");
    const photos = await prisma.guestPhotoUpload.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        originalName: true,
        contentType: true,
        fileSize: true,
        uploaderName: true,
        createdAt: true,
        guestInvitation: { select: { guestName: true, phone: true } },
      },
    });
    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Guest photo list could not be loaded.", error);
    return NextResponse.json({ error: "Guest photos could not be loaded." }, { status: 503 });
  }
}
