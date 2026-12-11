import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { toWhatsAppNumber } from "@/lib/whatsapp-phone";
import { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getS3Storage } from "@/lib/s3-storage";

const guestUpdateSchema = z.object({
  guestName: z.string().trim().min(1).max(160).optional(),
  phone: z.string().trim().max(30).optional(),
  maxGuests: z.number().int().min(1).max(20).optional(),
  active: z.boolean().optional(),
  rsvpEnabled: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to update guests." }, { status: 401 });
  const parsed = guestUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return NextResponse.json({ error: "No valid guest changes were provided." }, { status: 400 });
  try {
    const { id } = await context.params;
    const { prisma } = await import("@/lib/prisma");
    await prisma.guestInvitation.update({
      where: { id },
      data: { ...parsed.data, ...(parsed.data.phone !== undefined ? { phone: toWhatsAppNumber(parsed.data.phone) || null } : {}) },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to update guest invitation.", error);
    return NextResponse.json({ error: "Guest details could not be updated." }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to delete guests." }, { status: 401 });
  try {
    const { id } = await context.params;
    const { prisma } = await import("@/lib/prisma");
    const photos = await prisma.guestPhotoUpload.findMany({ where: { guestInvitationId: id }, select: { objectKey: true } });
    if (photos.length) {
      const { client, bucket } = getS3Storage();
      const result = await client.send(new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: photos.map(({ objectKey }) => ({ Key: objectKey })), Quiet: true },
      }));
      if (result.Errors?.length) throw new Error("Some guest photos could not be deleted from storage.");
    }
    await prisma.guestInvitation.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete guest invitation.", error);
    return NextResponse.json({ error: "Guest invitation could not be deleted." }, { status: 500 });
  }
}
