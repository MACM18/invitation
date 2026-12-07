import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE = "wedding_admin_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) return null;
  return value;
}

function sign(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function safeEqual(left: string, right: string) {
  const a = createHmac("sha256", "wedding-comparison").update(left).digest();
  const b = createHmac("sha256", "wedding-comparison").update(right).digest();
  return timingSafeEqual(a, b);
}

export function checkAdminCredentials(email: string, password: string) {
  const configuredEmail = process.env.ADMIN_EMAIL ?? "";
  const configuredPassword = process.env.ADMIN_PASSWORD ?? "";
  if (!configuredEmail || !configuredPassword) return false;
  return (
    safeEqual(email.trim().toLowerCase(), configuredEmail.trim().toLowerCase()) &&
    safeEqual(password, configuredPassword)
  );
}

export function attachAdminSession(response: NextResponse, email: string) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  const payload = Buffer.from(
    JSON.stringify({ email, expiresAt: Date.now() + SESSION_SECONDS * 1000 }),
  ).toString("base64url");
  const token = payload + "." + sign(payload, key);
  response.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export function clearAdminSession(response: NextResponse) {
  response.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export async function getAdminEmail() {
  const key = secret();
  if (!key) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload, key);
  if (!safeEqual(signature, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email: string;
      expiresAt: number;
    };
    if (parsed.expiresAt < Date.now()) return null;
    if (!safeEqual(parsed.email.trim().toLowerCase(), (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase())) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

export async function isAdminAuthenticated() {
  return Boolean(await getAdminEmail());
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const requestHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return Boolean(requestHost && originHost === requestHost);
  } catch {
    return false;
  }
}
