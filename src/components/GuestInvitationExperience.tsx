"use client";

import { useState } from "react";
import type { GuestView, LocaleKey, WeddingPageData } from "@/lib/types";
import { GuestRSVPPage, type ResponseStatus } from "@/components/GuestRSVP";
import { WeddingInvitation } from "@/components/WeddingInvitation";

type Props = {
  wedding: WeddingPageData;
  guest: GuestView;
  inviteToken: string;
  effectiveRsvpDeadline: string;
  rsvpOpen: boolean;
};

export function GuestInvitationExperience({ wedding, guest: initialGuest, inviteToken, effectiveRsvpDeadline, rsvpOpen }: Props) {
  const [guest, setGuest] = useState(initialGuest);
  const [showInvitation, setShowInvitation] = useState(initialGuest.status !== "PENDING");
  const [locale, setLocale] = useState<LocaleKey>("EN");

  if (showInvitation) {
    return <WeddingInvitation wedding={wedding} guest={guest} inviteToken={inviteToken} effectiveRsvpDeadline={effectiveRsvpDeadline} initialLocale={locale} />;
  }

  function handleSubmitted(response: { status: ResponseStatus; count: number; message: string }) {
    setGuest((current) => ({
      ...current,
      status: response.status,
      attendingCount: response.count,
      message: response.message,
    }));
    setShowInvitation(true);
  }

  return (
    <GuestRSVPPage
      wedding={wedding}
      guest={guest}
      token={inviteToken}
      deadline={effectiveRsvpDeadline}
      isOpen={rsvpOpen}
      onSubmitted={handleSubmitted}
      onLocaleChange={setLocale}
      onViewInvitation={() => setShowInvitation(true)}
    />
  );
}
