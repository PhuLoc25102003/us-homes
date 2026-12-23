-- CreateTable
CREATE TABLE "ListingReportLink" (
    "listingId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingReportLink_pkey" PRIMARY KEY ("listingId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ListingReportLink_tokenHash_key" ON "ListingReportLink"("tokenHash");

-- AddForeignKey
ALTER TABLE "ListingReportLink" ADD CONSTRAINT "ListingReportLink_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
