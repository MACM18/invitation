import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { inputToUtc } from "@/lib/time";

const copySchema = z.object({
  brideName: z.string().min(1).max(100),
  groomName: z.string().min(1).max(100),
  familyLine: z.string().min(1).max(300),
  invitationLine: z.string().min(1).max(500),
  storyTitle: z.string().min(1).max(160),
  storyBody: z.string().min(1).max(2500),
  faithTitle: z.string().min(1).max(160),
  scriptureReference: z.string().max(120),
  scriptureText: z.string().max(500),
  scheduleTitle: z.string().min(1).max(160),
  galleryTitle: z.string().min(1).max(160),
  venueTitle: z.string().min(1).max(160),
  rsvpTitle: z.string().min(1).max(160),
  rsvpIntro: z.string().min(1).max(500),
  rsvpDeadlineLabel: z.string().max(200),
  dressCode: z.string().max(200),
  closingLine: z.string().min(1).max(300),
});

const scheduleSchema = z.object({
  id: z.string().max(80).optional(),
  startsAt: z.string().min(1),
  venueName: z.string().min(1).max(180),
  address: z.string().min(1).max(300),
  mapsUrl: z.string().max(1000),
  sortOrder: z.number().int().min(0),
  translations: z.object({
    EN: z.object({ title: z.string().min(1).max(160), description: z.string().max(500) }),
    SI: z.object({ title: z.string().min(1).max(160), description: z.string().max(500) }),
  }),
});

const gallerySchema = z.object({
  imageUrl: z.string().min(1).max(2000),
  altEn: z.string().min(1).max(240),
  altSi: z.string().min(1).max(240),
  captionEn: z.string().max(240),
  captionSi: z.string().max(240),
  sortOrder: z.number().int().min(0),
});

const contentSchema = z.object({
  timezone: z.string().min(1).max(80),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  heroImageUrl: z.string().max(2000),
  musicUrl: z.string().max(2000),
  rsvpDeadline: z.string(),
  translations: z.object({ EN: copySchema, SI: copySchema }),
  schedule: z.array(scheduleSchema).min(1).max(12),
  gallery: z.array(gallerySchema).max(30),
});

function validateMediaUrl(value: string) {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to make changes." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = contentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the required content fields and try again." }, { status: 400 });
  const data = parsed.data;
  if (!validateMediaUrl(data.heroImageUrl) || !validateMediaUrl(data.musicUrl) || data.schedule.some((item) => !validateMediaUrl(item.mapsUrl)) || data.gallery.some((item) => !validateMediaUrl(item.imageUrl))) {
    return NextResponse.json({ error: "Use a valid http or https URL for images, music, and maps." }, { status: 400 });
  }

  try {
    const { prisma } = await import("@/lib/prisma");
    const deadline = inputToUtc(data.rsvpDeadline, data.timezone);
    await prisma.$transaction(async (tx) => {
      await tx.wedding.upsert({
        where: { id: "main" },
        create: {
          id: "main",
          timezone: data.timezone,
          accentColor: data.accentColor,
          isDemo: false,
          heroImageUrl: data.heroImageUrl || null,
          musicUrl: data.musicUrl || null,
          rsvpDeadline: deadline,
        },
        update: {
          timezone: data.timezone,
          accentColor: data.accentColor,
          isDemo: false,
          heroImageUrl: data.heroImageUrl || null,
          musicUrl: data.musicUrl || null,
          rsvpDeadline: deadline,
        },
      });

      await tx.weddingTranslation.deleteMany({ where: { weddingId: "main" } });
      await tx.weddingTranslation.createMany({
        data: (["EN", "SI"] as const).map((locale) => ({
          weddingId: "main",
          locale,
          ...data.translations[locale],
          scriptureReference: data.translations[locale].scriptureReference || null,
          scriptureText: data.translations[locale].scriptureText || null,
          dressCode: data.translations[locale].dressCode || null,
        })),
      });

      await tx.weddingScheduleItem.deleteMany({ where: { weddingId: "main" } });
      for (const item of data.schedule) {
        await tx.weddingScheduleItem.create({
          data: {
            weddingId: "main",
            startsAt: inputToUtc(item.startsAt, data.timezone) ?? new Date(),
            venueName: item.venueName,
            address: item.address,
            mapsUrl: item.mapsUrl || null,
            sortOrder: item.sortOrder,
            translations: {
              create: (["EN", "SI"] as const).map((locale) => ({
                locale,
                title: item.translations[locale].title,
                description: item.translations[locale].description,
              })),
            },
          },
        });
      }

      await tx.galleryImage.deleteMany({ where: { weddingId: "main" } });
      if (data.gallery.length > 0) {
        await tx.galleryImage.createMany({
          data: data.gallery.map((image) => ({
            weddingId: "main",
            imageUrl: image.imageUrl,
            altEn: image.altEn,
            altSi: image.altSi,
            captionEn: image.captionEn || null,
            captionSi: image.captionSi || null,
            sortOrder: image.sortOrder,
          })),
        });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to save invitation content.", error);
    return NextResponse.json({ error: "The invitation could not be saved. Check the database connection and date fields." }, { status: 500 });
  }
}
