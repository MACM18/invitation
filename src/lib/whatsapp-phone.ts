/** Convert a Sri Lankan local phone number to the international format WhatsApp requires. */
export function toWhatsAppNumber(value: string | null | undefined) {
  let digits = (value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = "94" + digits.slice(1);
  else if (digits.length === 9 && digits.startsWith("7")) digits = "94" + digits;
  return digits;
}
