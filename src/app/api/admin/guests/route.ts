import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { createInvitationToken, hashInvitationToken } from "@/lib/tokens";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { toWhatsAppNumber } from "@/lib/whatsapp-phone";
import { buildInvitationWhatsAppMessage } from "@/lib/whatsapp-message";

const createGuestSchema = z.object({
  guestName: z.string().trim().min(1).max(160),
  phone: z.string().trim().max(30).optional().default(""),
  maxGuests: z.number().int().min(1).max(20),
});

function shareUrl(base: string, token: string, guestName: string, brideName: string, groomName: string, phone?: string | null) {
  const link = new URL("/i/" + token, base).toString();
  const message = buildInvitationWhatsAppMessage({ guestName, groomName, brideName, link });
  const digits = toWhatsAppNumber(phone);
  const wa = new URL("https://wa.me/" + digits);
  wa.searchParams.set("text", message);
  return { link, whatsappUrl: wa.toString() };
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to view guests." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 503 });
  try {
    const { prisma } = await import("@/lib/prisma");
    const guests = await prisma.guestInvitation.findMany({
      orderBy: { guestName: "asc" },
      select: {
        id: true,
        guestName: true,
        phone: true,
        maxGuests: true,
        active: true,
        rsvpEnabled: true,
        status: true,
        attendingCount: true,
        message: true,
        rsvpUpdatedAt: true,
      },
    });
    return NextResponse.json({ guests });
  } catch (error) {
    console.error("Failed to load guest invitations.", error);
    return NextResponse.json({ error: "Guest invitations could not be loaded." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to add guests." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 503 });
  const parsed = createGuestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a name and a guest limit from 1 to 20." }, { status: 400 });
  const siteUrl = getPublicSiteUrl(request);
  if (!siteUrl) return NextResponse.json({ error: "Set SITE_URL to the public invitation domain, or configure your proxy to forward the public host." }, { status: 503 });

  try {
    const { prisma } = await import("@/lib/prisma");
    const token = createInvitationToken();
    const guest = await prisma.guestInvitation.create({
      data: {
        guestName: parsed.data.guestName,
        phone: toWhatsAppNumber(parsed.data.phone) || null,
        maxGuests: parsed.data.maxGuests,
        tokenHash: hashInvitationToken(token),
      },
    });
    const couple = await prisma.weddingTranslation.findUnique({
      where: { weddingId_locale: { weddingId: "main", locale: "EN" } },
      select: { brideName: true, groomName: true },
    });
    const invitation = shareUrl(
      siteUrl,
      token,
      guest.guestName,
      couple?.brideName ?? "the couple",
      couple?.groomName ?? "",
      guest.phone,
    );
    return NextResponse.json({ guest: { id: guest.id, guestName: guest.guestName, phone: guest.phone, maxGuests: guest.maxGuests, active: true, rsvpEnabled: true, status: guest.status, attendingCount: null, message: "" }, ...invitation });
  } catch (error) {
    console.error("Failed to create guest invitation.", error);
    return NextResponse.json({ error: "The guest invitation could not be created." }, { status: 500 });
  }
}
