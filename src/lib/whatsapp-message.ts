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
    "💌 *A wedding invitation*",
    "",
    `Dear ${guestName.trim()},`,
    "",
    "With joyful hearts, we invite you to share in the celebration of our wedding.",
    "",
    `🤍 *${coupleNames}* 🤍`,
    "",
    "✨ Your personal invitation has the celebration details and RSVP.",
    "🔗 *Open your invitation:*",
    link,
    "",
    "We would be honoured to celebrate this beautiful day with you.",
    "",
    "With love,",
    `*${coupleNames}*`,
  ].join("\n");
}
