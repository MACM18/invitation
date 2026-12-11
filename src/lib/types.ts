export type LocaleKey = "EN" | "SI";

export type WeddingCopy = {
  brideName: string;
  groomName: string;
  familyLine: string;
  invitationLine: string;
  storyTitle: string;
  storyBody: string;
  faithTitle: string;
  scriptureReference: string;
  scriptureText: string;
  scheduleTitle: string;
  galleryTitle: string;
  venueTitle: string;
  rsvpTitle: string;
  rsvpIntro: string;
  rsvpDeadlineLabel: string;
  dressCode: string;
  closingLine: string;
};

export type ScheduleCopy = {
  title: string;
  description: string;
};

export type WeddingSchedule = {
  id: string;
  startsAt: string;
  venueName: string;
  address: string;
  mapsUrl: string;
  sortOrder: number;
  translations: Record<LocaleKey, ScheduleCopy>;
};

export type WeddingGalleryImage = {
  id: string;
  objectKey: string;
  needsUpload: boolean;
  altEn: string;
  altSi: string;
  captionEn: string;
  captionSi: string;
  sortOrder: number;
};

export type WeddingPageData = {
  id: string;
  timezone: string;
  accentColor: string;
  isDemo: boolean;
  openingPortraitVideoKey: string;
  openingPortraitPosterKey: string;
  openingLandscapeVideoKey: string;
  openingLandscapePosterKey: string;
  heroPortraitVideoKey: string;
  heroPortraitPosterKey: string;
  heroLandscapeVideoKey: string;
  heroLandscapePosterKey: string;
  couplePortraitVideoKey: string;
  couplePortraitPosterKey: string;
  coupleLandscapeVideoKey: string;
  coupleLandscapePosterKey: string;
  showFaithNote: boolean;
  heroImageKey: string;
  heroImageNeedsUpload: boolean;
  musicKey: string;
  musicNeedsUpload: boolean;
  rsvpDeadline: string;
  translations: Record<LocaleKey, WeddingCopy>;
  schedule: WeddingSchedule[];
  gallery: WeddingGalleryImage[];
};

export type GuestView = {
  id: string;
  guestName: string;
  maxGuests: number;
  rsvpEnabled: boolean;
  status: "PENDING" | "ACCEPTED" | "MAYBE" | "DECLINED";
  attendingCount: number | null;
  message: string;
};
