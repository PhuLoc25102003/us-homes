-- CreateTable
CREATE TABLE "OpenHouse" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "timeZone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenHouse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OpenHouse_listingId_endsAt_idx" ON "OpenHouse"("listingId", "endsAt");

-- CreateIndex
CREATE INDEX "OpenHouse_endsAt_idx" ON "OpenHouse"("endsAt");

-- AddForeignKey
ALTER TABLE "OpenHouse" ADD CONSTRAINT "OpenHouse_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

