import { NextResponse } from "next/server";
import { clearAdminSession, isSameOrigin } from "@/lib/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  clearAdminSession(response);
  return response;
}
