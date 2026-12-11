import Link from "next/link";
import type { Metadata } from "next";
import { GuestInvitationExperience } from "@/components/GuestInvitationExperience";
import { getGuestByToken, getWeddingData } from "@/lib/data";
import { getEffectiveRsvpDeadline, isRsvpClosed } from "@/lib/rsvp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GuestInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [guest, wedding] = await Promise.all([getGuestByToken(token), getWeddingData()]);
  if (!guest) {
    return (
      <main className="invite-unavailable">
        <div className="tiny-mark" aria-hidden="true">✳</div>
        <p className="eyebrow">A personal invitation</p>
        <h1>This invitation link is unavailable</h1>
        <p>Please contact the couple if you need a fresh link.</p>
        <Link className="text-link" href="/">View the wedding details</Link>
      </main>
    );
  }
  const effectiveDeadline = getEffectiveRsvpDeadline(wedding.rsvpDeadline, wedding.schedule[0]?.startsAt);
  const effectiveDeadlineIso = effectiveDeadline?.toISOString() ?? "";
  return (
    <GuestInvitationExperience
      wedding={wedding}
      guest={guest}
      inviteToken={token}
      effectiveRsvpDeadline={effectiveDeadlineIso}
      rsvpOpen={guest.rsvpEnabled && !isRsvpClosed(effectiveDeadline)}
    />
  );
}
