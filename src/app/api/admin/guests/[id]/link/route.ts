import { NextResponse } from "next/server";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { createInvitationToken, hashInvitationToken } from "@/lib/tokens";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to issue a guest link." }, { status: 401 });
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
    const link = new URL("/i/" + token, process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).toString();
    const message = "Dear " + existing.guestName + ", " + (couple?.brideName ?? "the couple") + " and " + (couple?.groomName ?? "") + " warmly invite you to celebrate their wedding. Please reply here: " + link;
    const whatsapp = new URL("https://wa.me/" + (existing.phone ?? "").replace(/\D/g, ""));
    whatsapp.searchParams.set("text", message);
    return NextResponse.json({ link, whatsappUrl: whatsapp.toString() });
  } catch (error) {
    console.error("Failed to issue guest link.", error);
    return NextResponse.json({ error: "A new invitation link could not be issued." }, { status: 500 });
  }
}
