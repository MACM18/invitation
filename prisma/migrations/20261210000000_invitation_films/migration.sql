ALTER TABLE "Wedding"
ADD COLUMN "openingPortraitVideoKey" TEXT,
ADD COLUMN "openingPortraitPosterKey" TEXT,
ADD COLUMN "openingLandscapeVideoKey" TEXT,
ADD COLUMN "openingLandscapePosterKey" TEXT,
ADD COLUMN "heroPortraitVideoKey" TEXT,
ADD COLUMN "heroPortraitPosterKey" TEXT,
ADD COLUMN "heroLandscapeVideoKey" TEXT,
ADD COLUMN "heroLandscapePosterKey" TEXT,
ADD COLUMN "showFaithNote" BOOLEAN NOT NULL DEFAULT true;
