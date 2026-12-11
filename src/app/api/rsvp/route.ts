import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/session";
import { hashInvitationToken } from "@/lib/tokens";
import { getEffectiveRsvpDeadline, isRsvpClosed } from "@/lib/rsvp";

const responseSchema = z.object({
  token: z.string().min(24).max(200),
  status: z.enum(["ACCEPTED", "MAYBE", "DECLINED"]),
  attendingCount: z.number().int().min(0).max(20),
  message: z.string().max(500).optional().default(""),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "RSVPs are temporarily unavailable." }, { status: 503 });
  const parsed = responseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your RSVP details and try again." }, { status: 400 });

  try {
    const { prisma } = await import("@/lib/prisma");
    const guest = await prisma.guestInvitation.findUnique({ where: { tokenHash: hashInvitationToken(parsed.data.token) } });
    if (!guest || !guest.active) return NextResponse.json({ error: "This invitation link is no longer active." }, { status: 404 });
    if (!guest.rsvpEnabled) return NextResponse.json({ error: "RSVPs are currently closed for this invitation." }, { status: 403 });
    const wedding = await prisma.wedding.findUnique({
      where: { id: "main" },
      select: { rsvpDeadline: true, schedule: { orderBy: { sortOrder: "asc" }, take: 1, select: { startsAt: true } } },
    });
    const deadline = getEffectiveRsvpDeadline(wedding?.rsvpDeadline, wedding?.schedule[0]?.startsAt);
    if (isRsvpClosed(deadline)) {
      return NextResponse.json({ error: "The RSVP deadline has passed. Please contact the couple directly." }, { status: 410 });
    }
    if (parsed.data.status === "ACCEPTED" && (parsed.data.attendingCount < 1 || parsed.data.attendingCount > guest.maxGuests)) {
      return NextResponse.json({ error: "The number attending must be between 1 and your invitation limit of " + guest.maxGuests + "." }, { status: 400 });
    }
    if (parsed.data.status !== "ACCEPTED" && parsed.data.attendingCount !== 0) {
      return NextResponse.json({ error: "A maybe or declined reply must have zero guests attending." }, { status: 400 });
    }
    await prisma.guestInvitation.update({
      where: { id: guest.id },
      data: {
        status: parsed.data.status,
        attendingCount: parsed.data.attendingCount,
        message: parsed.data.message || null,
        rsvpUpdatedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to save RSVP.", error);
    return NextResponse.json({ error: "Your reply could not be saved. Please try again." }, { status: 500 });
  }
}
