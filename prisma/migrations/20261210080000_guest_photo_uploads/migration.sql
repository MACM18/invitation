CREATE TABLE "GuestPhotoUpload" (
    "id" TEXT NOT NULL,
    "guestInvitationId" TEXT NOT NULL,
    "uploaderName" TEXT,
    "objectKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "visitorSessionHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestPhotoUpload_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GuestPhotoUpload_objectKey_key" ON "GuestPhotoUpload"("objectKey");
CREATE INDEX "GuestPhotoUpload_createdAt_idx" ON "GuestPhotoUpload"("createdAt");
CREATE INDEX "GuestPhotoUpload_guestInvitationId_createdAt_idx" ON "GuestPhotoUpload"("guestInvitationId", "createdAt");

ALTER TABLE "GuestPhotoUpload" ADD CONSTRAINT "GuestPhotoUpload_guestInvitationId_fkey"
FOREIGN KEY ("guestInvitationId") REFERENCES "GuestInvitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
