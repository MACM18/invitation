-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('EN', 'SI');

-- CreateEnum
CREATE TYPE "RsvpStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "Wedding" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "accentColor" TEXT NOT NULL DEFAULT '#bd5c65',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "heroImageUrl" TEXT,
    "musicUrl" TEXT,
    "rsvpDeadline" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Wedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeddingTranslation" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "locale" "Locale" NOT NULL,
    "brideName" TEXT NOT NULL,
    "groomName" TEXT NOT NULL,
    "familyLine" TEXT NOT NULL,
    "invitationLine" TEXT NOT NULL,
    "storyTitle" TEXT NOT NULL,
    "storyBody" TEXT NOT NULL,
    "faithTitle" TEXT NOT NULL,
    "scriptureReference" TEXT,
    "scriptureText" TEXT,
    "scheduleTitle" TEXT NOT NULL,
    "galleryTitle" TEXT NOT NULL,
    "venueTitle" TEXT NOT NULL,
    "rsvpTitle" TEXT NOT NULL,
    "rsvpIntro" TEXT NOT NULL,
    "rsvpDeadlineLabel" TEXT NOT NULL,
    "dressCode" TEXT,
    "closingLine" TEXT NOT NULL,

    CONSTRAINT "WeddingTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeddingScheduleItem" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "venueName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "mapsUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WeddingScheduleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleItemTranslation" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "locale" "Locale" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "ScheduleItemTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GalleryImage" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "altEn" TEXT NOT NULL,
    "altSi" TEXT NOT NULL,
    "captionEn" TEXT,
    "captionSi" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GalleryImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestInvitation" (
    "id" TEXT NOT NULL,
    "guestName" TEXT NOT NULL,
    "phone" TEXT,
    "maxGuests" INTEGER NOT NULL DEFAULT 1,
    "tokenHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "status" "RsvpStatus" NOT NULL DEFAULT 'PENDING',
    "attendingCount" INTEGER,
    "message" TEXT,
    "rsvpUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WeddingTranslation_weddingId_locale_key" ON "WeddingTranslation"("weddingId", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleItemTranslation_scheduleId_locale_key" ON "ScheduleItemTranslation"("scheduleId", "locale");

-- CreateIndex
CREATE INDEX "GalleryImage_weddingId_sortOrder_idx" ON "GalleryImage"("weddingId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "GuestInvitation_tokenHash_key" ON "GuestInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "GuestInvitation_guestName_idx" ON "GuestInvitation"("guestName");

-- CreateIndex
CREATE INDEX "GuestInvitation_status_idx" ON "GuestInvitation"("status");

-- AddForeignKey
ALTER TABLE "WeddingTranslation" ADD CONSTRAINT "WeddingTranslation_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeddingScheduleItem" ADD CONSTRAINT "WeddingScheduleItem_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleItemTranslation" ADD CONSTRAINT "ScheduleItemTranslation_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "WeddingScheduleItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryImage" ADD CONSTRAINT "GalleryImage_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
