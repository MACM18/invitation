export function buildInvitationWhatsAppMessage({
  guestName,
  groomName,
  brideName,
  link,
}: {
  guestName: string;
  groomName: string;
  brideName: string;
  link: string;
}) {
  const coupleNames = [groomName.trim(), brideName.trim()].filter(Boolean).join(" & ") || "the couple";

  return [
    `*A wedding invitation from ${coupleNames}*`,
    "",
    `Dear ${guestName.trim()},`,
    "",
    "With joyful hearts, we invite you to celebrate our wedding with us.",
    "",
    "*Open your personal invitation and RSVP:*",
    link,
    "",
    "We would be honoured by your presence.",
    "",
    "With love,",
    `*${coupleNames}*`,
  ].join("\n");
}
