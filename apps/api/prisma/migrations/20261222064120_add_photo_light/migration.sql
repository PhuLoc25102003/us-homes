-- CreateEnum
CREATE TYPE "PhotoLight" AS ENUM ('day', 'night');

-- AlterTable
ALTER TABLE "ListingPhoto" ADD COLUMN     "light" "PhotoLight";
