import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";

const updateSchema = z.object({ action: z.enum(["hide", "show", "trash", "restore"]) });
const RECOVERY_MS = 30 * 24 * 60 * 60 * 1000;
type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to manage guest photos." }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid photo action." }, { status: 400 });

  try {
    const { id } = await context.params;
    const { prisma } = await import("@/lib/prisma");
    const photo = await prisma.guestPhotoUpload.findUnique({ where: { id }, select: { id: true, hiddenAt: true, deletedAt: true } });
    if (!photo) return NextResponse.json({ error: "Photo not found." }, { status: 404 });

    const now = new Date();
    const expired = photo.deletedAt !== null && now.getTime() - photo.deletedAt.getTime() >= RECOVERY_MS;
    if (parsed.data.action === "restore") {
      if (!photo.deletedAt) return NextResponse.json({ error: "This photo is not in the recovery folder." }, { status: 409 });
      if (expired) return NextResponse.json({ error: "The 30-day recovery period has ended." }, { status: 410 });
      await prisma.guestPhotoUpload.update({ where: { id }, data: { deletedAt: null, hiddenAt: null } });
    } else {
      if (photo.deletedAt) return NextResponse.json({ error: "Restore this photo before changing its visibility." }, { status: 409 });
      const data = parsed.data.action === "hide"
        ? { hiddenAt: now }
        : parsed.data.action === "show"
          ? { hiddenAt: null }
          : { deletedAt: now };
      await prisma.guestPhotoUpload.update({ where: { id }, data });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Guest photo could not be updated.", error);
    return NextResponse.json({ error: "Photo changes could not be saved." }, { status: 500 });
  }
}
