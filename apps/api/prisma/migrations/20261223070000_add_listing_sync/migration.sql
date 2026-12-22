-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "sourceUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ListingSync" (
    "source" TEXT NOT NULL,
    "modifiedSince" TIMESTAMP(3),
    "reconciledAt" TIMESTAMP(3),
    "lastRunAt" TIMESTAMP(3),
    "lastError" TEXT,
    "lockedBy" TEXT,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "ListingSync_pkey" PRIMARY KEY ("source")
);

