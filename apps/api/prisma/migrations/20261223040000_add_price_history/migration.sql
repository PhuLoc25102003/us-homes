-- CreateTable
CREATE TABLE "ListingPriceEvent" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "priceUsd" INTEGER NOT NULL,
    "previousPriceUsd" INTEGER,
    "status" "ListingStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingPriceEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceAlert" (
    "userId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceAlert_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "ListingPriceEvent_listingId_createdAt_idx" ON "ListingPriceEvent"("listingId", "createdAt");

-- AddForeignKey
ALTER TABLE "ListingPriceEvent" ADD CONSTRAINT "ListingPriceEvent_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlert" ADD CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Nhà đang có: một dòng gốc, để lần đổi giá sau có mốc so sánh.
INSERT INTO "ListingPriceEvent" ("id", "listingId", "priceUsd", "status", "createdAt")
SELECT gen_random_uuid()::text, "id", "priceUsd", "status", "listedAt" FROM "Listing";
