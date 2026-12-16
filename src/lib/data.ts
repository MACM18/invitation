import { defaultWedding } from "@/lib/default-content";
import type {
  GuestView,
  LocaleKey,
  WeddingCopy,
  WeddingGalleryImage,
  WeddingPageData,
  WeddingSchedule,
} from "@/lib/types";
import { hashInvitationToken } from "@/lib/tokens";
import { normalizeStoredMediaKey } from "@/lib/media";
import { normalizeWeddingAccent } from "@/lib/wedding-theme";

export async function getWeddingData(): Promise<WeddingPageData> {
  if (!process.env.DATABASE_URL) return defaultWedding;
  try {
    const { prisma } = await import("@/lib/prisma");
    const wedding = await prisma.wedding.findUnique({
      where: { id: "main" },
      include: {
        translations: true,
        schedule: { include: { translations: true }, orderBy: { sortOrder: "asc" } },
        gallery: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!wedding) return defaultWedding;

    const translations = { ...defaultWedding.translations };
    for (const copy of wedding.translations) {
      translations[copy.locale as LocaleKey] = {
        brideName: copy.brideName,
        groomName: copy.groomName,
        familyLine: copy.familyLine,
        invitationLine: copy.invitationLine,
        storyTitle: copy.storyTitle,
        storyBody: copy.storyBody,
        faithTitle: copy.faithTitle,
        scriptureReference: copy.scriptureReference ?? "",
        scriptureText: copy.scriptureText ?? "",
        scheduleTitle: copy.scheduleTitle,
        galleryTitle: copy.galleryTitle,
        venueTitle: copy.venueTitle,
        rsvpTitle: copy.rsvpTitle,
        rsvpIntro: copy.rsvpIntro,
        rsvpDeadlineLabel: copy.rsvpDeadlineLabel,
        dressCode: copy.dressCode ?? "",
        closingLine: copy.closingLine,
      };
    }

    const schedule: WeddingSchedule[] = wedding.schedule.map((item) => {
      const localized = {
        EN: { title: "", description: "" },
        SI: { title: "", description: "" },
      };
      for (const copy of item.translations) {
        localized[copy.locale as LocaleKey] = { title: copy.title, description: copy.description };
      }
      return {
        id: item.id,
        startsAt: item.startsAt.toISOString(),
        venueName: item.venueName,
        address: item.address,
        mapsUrl: item.mapsUrl ?? "",
        sortOrder: item.sortOrder,
        translations: localized,
      };
    });

    const gallery: WeddingGalleryImage[] = wedding.gallery.map((image) => {
      const media = normalizeStoredMediaKey(image.objectKey, "image");
      return {
        id: image.id,
        objectKey: media.key,
        needsUpload: media.needsUpload,
        altEn: image.altEn,
        altSi: image.altSi,
        captionEn: image.captionEn ?? "",
        captionSi: image.captionSi ?? "",
        sortOrder: image.sortOrder,
      };
    });

    const heroImage = normalizeStoredMediaKey(wedding.heroImageKey, "image");
    const music = normalizeStoredMediaKey(wedding.musicKey, "audio");

    return {
      id: wedding.id,
      timezone: wedding.timezone,
      accentColor: normalizeWeddingAccent(wedding.accentColor),
      isDemo: wedding.isDemo,
      openingPortraitVideoKey: normalizeStoredMediaKey(wedding.openingPortraitVideoKey, "video").key,
      openingPortraitPosterKey: normalizeStoredMediaKey(wedding.openingPortraitPosterKey, "image").key,
      openingLandscapeVideoKey: normalizeStoredMediaKey(wedding.openingLandscapeVideoKey, "video").key,
      openingLandscapePosterKey: normalizeStoredMediaKey(wedding.openingLandscapePosterKey, "image").key,
      heroPortraitVideoKey: normalizeStoredMediaKey(wedding.heroPortraitVideoKey, "video").key,
      heroPortraitPosterKey: normalizeStoredMediaKey(wedding.heroPortraitPosterKey, "image").key,
      heroLandscapeVideoKey: normalizeStoredMediaKey(wedding.heroLandscapeVideoKey, "video").key,
      heroLandscapePosterKey: normalizeStoredMediaKey(wedding.heroLandscapePosterKey, "image").key,
      couplePortraitVideoKey: normalizeStoredMediaKey(wedding.couplePortraitVideoKey, "video").key,
      couplePortraitPosterKey: normalizeStoredMediaKey(wedding.couplePortraitPosterKey, "image").key,
      coupleLandscapeVideoKey: normalizeStoredMediaKey(wedding.coupleLandscapeVideoKey, "video").key,
      coupleLandscapePosterKey: normalizeStoredMediaKey(wedding.coupleLandscapePosterKey, "image").key,
      showFaithNote: wedding.showFaithNote,
      heroImageKey: heroImage.key,
      heroImageNeedsUpload: heroImage.needsUpload,
      musicKey: music.key,
      musicNeedsUpload: music.needsUpload,
      rsvpDeadline: wedding.rsvpDeadline?.toISOString() ?? "",
      translations,
      schedule,
      gallery,
    };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("PostgreSQL is not available; showing the initial invitation details.");
      return defaultWedding;
    }
    throw error;
  }
}

export async function getGuestByToken(token: string): Promise<GuestView | null> {
  if (!process.env.DATABASE_URL || !token || token.length > 200) return null;
  const { prisma } = await import("@/lib/prisma");
  const guest = await prisma.guestInvitation.findUnique({ where: { tokenHash: hashInvitationToken(token) } });
  if (!guest || !guest.active) return null;
  return {
    id: guest.id,
    guestName: guest.guestName,
    maxGuests: guest.maxGuests,
    rsvpEnabled: guest.rsvpEnabled,
    status: guest.status,
    attendingCount: guest.attendingCount,
    message: guest.message ?? "",
  };
}

export function copyForLocale(data: WeddingPageData, locale: LocaleKey): WeddingCopy {
  return data.translations[locale] ?? data.translations.EN;
}
