import { NextResponse } from "next/server";
import { z } from "zod";
import { attachAdminSession, checkAdminCredentials, isSameOrigin } from "@/lib/session";

const loginSchema = z.object({
  email: z.string().email().max(250),
  password: z.string().min(1).max(200),
});

const loginAttempts = new Map<string, { count: number; resetsAt: number }>();

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const attempt = loginAttempts.get(address);
  if (attempt && attempt.resetsAt > now && attempt.count >= 10) {
    return NextResponse.json({ error: "Too many sign-in attempts. Please wait a few minutes." }, { status: 429 });
  }
  if (!parsed.success || !checkAdminCredentials(parsed.data.email, parsed.data.password)) {
    loginAttempts.set(address, {
      count: attempt && attempt.resetsAt > now ? attempt.count + 1 : 1,
      resetsAt: attempt && attempt.resetsAt > now ? attempt.resetsAt : now + 15 * 60 * 1000,
    });
    return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
  }
  loginAttempts.delete(address);
  try {
    const response = NextResponse.json({ ok: true });
    attachAdminSession(response, parsed.data.email.trim().toLowerCase());
    return response;
  } catch {
    return NextResponse.json({ error: "Admin session is not configured on this server." }, { status: 503 });
  }
}
