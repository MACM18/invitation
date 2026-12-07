import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/session";

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to export RSVPs." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 503 });
  const { prisma } = await import("@/lib/prisma");
  const guests = await prisma.guestInvitation.findMany({ orderBy: { guestName: "asc" } });
  const rows = [
    ["Guest", "Phone", "Status", "Allowed guests", "Attending", "Message", "Last response"],
    ...guests.map((guest) => [
      guest.guestName,
      guest.phone ?? "",
      guest.status,
      guest.maxGuests,
      guest.attendingCount ?? "",
      guest.message ?? "",
      guest.rsvpUpdatedAt?.toISOString() ?? "",
    ]),
  ];
  const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="wedding-rsvps.csv"',
      "cache-control": "no-store",
    },
  });
}
