-- CreateEnum
CREATE TYPE "TourPart" AS ENUM ('morning', 'afternoon', 'evening');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "tourDate" DATE,
ADD COLUMN     "tourPart" "TourPart";

