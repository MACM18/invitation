ALTER TABLE "GuestPhotoUpload"
ADD COLUMN "hiddenAt" TIMESTAMP(3),
ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "GuestPhotoUpload_hiddenAt_deletedAt_createdAt_idx"
ON "GuestPhotoUpload"("hiddenAt", "deletedAt", "createdAt");

CREATE INDEX "GuestPhotoUpload_deletedAt_idx"
ON "GuestPhotoUpload"("deletedAt");
