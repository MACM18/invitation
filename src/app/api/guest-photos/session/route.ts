import { NextResponse } from "next/server";
import { hashInvitationToken } from "@/lib/tokens";
import { isSameOrigin } from "@/lib/session";
import { createGuestPhotoSession, GUEST_PHOTO_COOKIE } from "@/lib/guest-photo-session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Photo sharing is not available yet." }, { status: 503 });
  const body = await request.json().catch(() => null) as { token?: unknown } | null;
  if (typeof body?.token !== "string" || body.token.length > 200) return NextResponse.json({ error: "This invitation link is invalid." }, { status: 400 });

  try {
    const { prisma } = await import("@/lib/prisma");
    const guest = await prisma.guestInvitation.findUnique({ where: { tokenHash: hashInvitationToken(body.token) }, select: { id: true, active: true } });
    if (!guest?.active) return NextResponse.json({ error: "This invitation link is no longer active." }, { status: 403 });
    const session = createGuestPhotoSession(guest.id);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(GUEST_PHOTO_COOKIE, session.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: session.maxAge,
    });
    return response;
  } catch (error) {
    console.error("Guest photo session could not be created.", error);
    return NextResponse.json({ error: "Photo sharing could not be prepared. Please refresh and try again." }, { status: 503 });
  }
}
