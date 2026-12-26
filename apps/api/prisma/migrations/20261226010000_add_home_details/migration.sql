-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "garageSpaces" INTEGER,
ADD COLUMN     "renovatedYear" INTEGER,
ADD COLUMN     "roofYear" INTEGER,
ADD COLUMN     "rooms" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "stories" INTEGER;
