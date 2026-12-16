import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated, isSameOrigin } from "@/lib/session";
import { inputToUtc } from "@/lib/time";
import { isMediaObjectKey } from "@/lib/media";
import { GOLD_ACCENT_VALUES } from "@/lib/wedding-theme";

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
  objectKey: z.string().min(1).max(200),
  altEn: z.string().min(1).max(240),
  altSi: z.string().min(1).max(240),
  captionEn: z.string().max(240),
  captionSi: z.string().max(240),
  sortOrder: z.number().int().min(0),
});

const contentSchema = z.object({
  timezone: z.string().min(1).max(80),
  accentColor: z.enum(GOLD_ACCENT_VALUES),
  openingPortraitVideoKey: z.string().max(200).optional(),
  openingPortraitPosterKey: z.string().max(200).optional(),
  openingLandscapeVideoKey: z.string().max(200).optional(),
  openingLandscapePosterKey: z.string().max(200).optional(),
  heroPortraitVideoKey: z.string().max(200).optional(),
  heroPortraitPosterKey: z.string().max(200).optional(),
  heroLandscapeVideoKey: z.string().max(200).optional(),
  heroLandscapePosterKey: z.string().max(200).optional(),
  couplePortraitVideoKey: z.string().max(200).optional(),
  couplePortraitPosterKey: z.string().max(200).optional(),
  coupleLandscapeVideoKey: z.string().max(200).optional(),
  coupleLandscapePosterKey: z.string().max(200).optional(),
  showFaithNote: z.boolean().optional(),
  heroImageKey: z.string().max(200),
  musicKey: z.string().max(200),
  rsvpDeadline: z.string(),
  translations: z.object({ EN: copySchema, SI: copySchema }),
  schedule: z.array(scheduleSchema).min(1).max(12),
  gallery: z.array(gallerySchema).max(30),
});

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Sign in to make changes." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = contentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the required content fields and try again." }, { status: 400 });
  const data = parsed.data;
  if (
    (data.openingPortraitVideoKey && !isMediaObjectKey(data.openingPortraitVideoKey, "video")) ||
    (data.openingPortraitPosterKey && !isMediaObjectKey(data.openingPortraitPosterKey, "image")) ||
    (data.openingLandscapeVideoKey && !isMediaObjectKey(data.openingLandscapeVideoKey, "video")) ||
    (data.openingLandscapePosterKey && !isMediaObjectKey(data.openingLandscapePosterKey, "image")) ||
    (data.heroPortraitVideoKey && !isMediaObjectKey(data.heroPortraitVideoKey, "video")) ||
    (data.heroPortraitPosterKey && !isMediaObjectKey(data.heroPortraitPosterKey, "image")) ||
    (data.heroLandscapeVideoKey && !isMediaObjectKey(data.heroLandscapeVideoKey, "video")) ||
    (data.heroLandscapePosterKey && !isMediaObjectKey(data.heroLandscapePosterKey, "image")) ||
    (data.couplePortraitVideoKey && !isMediaObjectKey(data.couplePortraitVideoKey, "video")) ||
    (data.couplePortraitPosterKey && !isMediaObjectKey(data.couplePortraitPosterKey, "image")) ||
    (data.coupleLandscapeVideoKey && !isMediaObjectKey(data.coupleLandscapeVideoKey, "video")) ||
    (data.coupleLandscapePosterKey && !isMediaObjectKey(data.coupleLandscapePosterKey, "image")) ||
    (data.heroImageKey && !isMediaObjectKey(data.heroImageKey, "image")) ||
    (data.musicKey && !isMediaObjectKey(data.musicKey, "audio")) ||
    data.gallery.some((item) => !isMediaObjectKey(item.objectKey, "image")) ||
    data.schedule.some((item) => {
      if (!item.mapsUrl) return false;
      try {
        return !["http:", "https:"].includes(new URL(item.mapsUrl).protocol);
      } catch {
        return true;
      }
    })
  ) {
    return NextResponse.json({ error: "Upload invitation media to the configured S3 bucket and use valid http or https map links." }, { status: 400 });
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
          openingPortraitVideoKey: data.openingPortraitVideoKey === undefined ? undefined : data.openingPortraitVideoKey || null,
          openingPortraitPosterKey: data.openingPortraitPosterKey === undefined ? undefined : data.openingPortraitPosterKey || null,
          openingLandscapeVideoKey: data.openingLandscapeVideoKey === undefined ? undefined : data.openingLandscapeVideoKey || null,
          openingLandscapePosterKey: data.openingLandscapePosterKey === undefined ? undefined : data.openingLandscapePosterKey || null,
          heroPortraitVideoKey: data.heroPortraitVideoKey === undefined ? undefined : data.heroPortraitVideoKey || null,
          heroPortraitPosterKey: data.heroPortraitPosterKey === undefined ? undefined : data.heroPortraitPosterKey || null,
          heroLandscapeVideoKey: data.heroLandscapeVideoKey === undefined ? undefined : data.heroLandscapeVideoKey || null,
          heroLandscapePosterKey: data.heroLandscapePosterKey === undefined ? undefined : data.heroLandscapePosterKey || null,
          couplePortraitVideoKey: data.couplePortraitVideoKey === undefined ? undefined : data.couplePortraitVideoKey || null,
          couplePortraitPosterKey: data.couplePortraitPosterKey === undefined ? undefined : data.couplePortraitPosterKey || null,
          coupleLandscapeVideoKey: data.coupleLandscapeVideoKey === undefined ? undefined : data.coupleLandscapeVideoKey || null,
          coupleLandscapePosterKey: data.coupleLandscapePosterKey === undefined ? undefined : data.coupleLandscapePosterKey || null,
          showFaithNote: data.showFaithNote,
          heroImageKey: data.heroImageKey || null,
          musicKey: data.musicKey || null,
          rsvpDeadline: deadline,
        },
        update: {
          timezone: data.timezone,
          accentColor: data.accentColor,
          isDemo: false,
          openingPortraitVideoKey: data.openingPortraitVideoKey === undefined ? undefined : data.openingPortraitVideoKey || null,
          openingPortraitPosterKey: data.openingPortraitPosterKey === undefined ? undefined : data.openingPortraitPosterKey || null,
          openingLandscapeVideoKey: data.openingLandscapeVideoKey === undefined ? undefined : data.openingLandscapeVideoKey || null,
          openingLandscapePosterKey: data.openingLandscapePosterKey === undefined ? undefined : data.openingLandscapePosterKey || null,
          heroPortraitVideoKey: data.heroPortraitVideoKey === undefined ? undefined : data.heroPortraitVideoKey || null,
          heroPortraitPosterKey: data.heroPortraitPosterKey === undefined ? undefined : data.heroPortraitPosterKey || null,
          heroLandscapeVideoKey: data.heroLandscapeVideoKey === undefined ? undefined : data.heroLandscapeVideoKey || null,
          heroLandscapePosterKey: data.heroLandscapePosterKey === undefined ? undefined : data.heroLandscapePosterKey || null,
          couplePortraitVideoKey: data.couplePortraitVideoKey === undefined ? undefined : data.couplePortraitVideoKey || null,
          couplePortraitPosterKey: data.couplePortraitPosterKey === undefined ? undefined : data.couplePortraitPosterKey || null,
          coupleLandscapeVideoKey: data.coupleLandscapeVideoKey === undefined ? undefined : data.coupleLandscapeVideoKey || null,
          coupleLandscapePosterKey: data.coupleLandscapePosterKey === undefined ? undefined : data.coupleLandscapePosterKey || null,
          showFaithNote: data.showFaithNote,
          heroImageKey: data.heroImageKey || null,
          musicKey: data.musicKey || null,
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
            objectKey: image.objectKey,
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
