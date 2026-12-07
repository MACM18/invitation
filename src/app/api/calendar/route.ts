import { NextResponse } from "next/server";
import { getWeddingData } from "@/lib/data";

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function icsDate(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export async function GET() {
  const wedding = await getWeddingData();
  const events = wedding.schedule.map((item) => [
    "BEGIN:VEVENT",
    "UID:" + item.id + "@wedding-invitation",
    "DTSTAMP:" + icsDate(new Date().toISOString()),
    "DTSTART:" + icsDate(item.startsAt),
    "DTEND:" + icsDate(new Date(new Date(item.startsAt).getTime() + 90 * 60 * 1000).toISOString()),
    "SUMMARY:" + escapeIcs(item.translations.EN.title),
    "DESCRIPTION:" + escapeIcs(item.translations.EN.description),
    "LOCATION:" + escapeIcs(item.venueName + ", " + item.address),
    "END:VEVENT",
  ].join("\r\n")).join("\r\n");
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wedding Invitation//Catholic Wedding//EN",
    "CALSCALE:GREGORIAN",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
  return new NextResponse(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="wedding-date.ics"',
      "cache-control": "public, max-age=3600",
    },
  });
}
