import { NextResponse } from "next/server";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { createInvitationToken, hashInvitationToken } from "@/lib/tokens";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { toWhatsAppNumber } from "@/lib/whatsapp-phone";
import { buildInvitationWhatsAppMessage } from "@/lib/whatsapp-message";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to issue a guest link." }, { status: 401 });
  const siteUrl = getPublicSiteUrl(request);
  if (!siteUrl) return NextResponse.json({ error: "Set SITE_URL to the public invitation domain, or configure your proxy to forward the public host." }, { status: 503 });
  try {
    const { id } = await context.params;
    const { prisma } = await import("@/lib/prisma");
    const existing = await prisma.guestInvitation.findUnique({ where: { id } });
    if (!existing || !existing.active) return NextResponse.json({ error: "This invitation is disabled." }, { status: 404 });
    const token = createInvitationToken();
    await prisma.guestInvitation.update({ where: { id }, data: { tokenHash: hashInvitationToken(token) } });
    const couple = await prisma.weddingTranslation.findUnique({
      where: { weddingId_locale: { weddingId: "main", locale: "EN" } },
      select: { brideName: true, groomName: true },
    });
    const link = new URL("/i/" + token, siteUrl).toString();
    const message = buildInvitationWhatsAppMessage({
      guestName: existing.guestName,
      groomName: couple?.groomName ?? "",
      brideName: couple?.brideName ?? "",
      link,
    });
    const whatsapp = new URL("https://wa.me/" + toWhatsAppNumber(existing.phone));
    whatsapp.searchParams.set("text", message);
    return NextResponse.json({ link, whatsappUrl: whatsapp.toString() });
  } catch (error) {
    console.error("Failed to issue guest link.", error);
    return NextResponse.json({ error: "A new invitation link could not be issued." }, { status: 500 });
  }
}
