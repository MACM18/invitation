import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const GUEST_PHOTO_COOKIE = "wedding_guest_photos";
const SESSION_SECONDS = 60 * 60 * 24 * 60;

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update("guest-photo-session:").update(payload).digest("base64url");
}

export function createGuestPhotoSession(guestInvitationId: string) {
  const secret = getSecret();
  if (!secret) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  const visitorId = randomBytes(32).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ guestInvitationId, visitorId, expiresAt: Date.now() + SESSION_SECONDS * 1000 })).toString("base64url");
  return { value: `${payload}.${signature(payload, secret)}`, maxAge: SESSION_SECONDS };
}

export function verifyGuestPhotoSession(value: string | undefined) {
  const secret = getSecret();
  if (!secret || !value) return null;
  const [payload, providedSignature] = value.split(".");
  if (!payload || !providedSignature) return null;
  const expectedSignature = signature(payload, secret);
  const expected = Buffer.from(expectedSignature);
  const provided = Buffer.from(providedSignature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      guestInvitationId: string;
      visitorId: string;
      expiresAt: number;
    };
    if (!parsed.guestInvitationId || !parsed.visitorId || parsed.expiresAt < Date.now()) return null;
    return { guestInvitationId: parsed.guestInvitationId, visitorSessionHash: createHash("sha256").update(parsed.visitorId).digest("hex") };
  } catch {
    return null;
  }
}
