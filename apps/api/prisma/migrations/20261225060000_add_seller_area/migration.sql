-- AlterTable
ALTER TABLE "SellerRequest" ADD COLUMN     "listingId" TEXT,
ADD COLUMN     "locale" TEXT,
ADD COLUMN     "senderId" TEXT;

-- CreateTable
CREATE TABLE "SellerReply" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "senderId" TEXT,
    "fromClient" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListingViewDay" (
    "listingId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ListingViewDay_pkey" PRIMARY KEY ("listingId","day")
);

-- CreateIndex
CREATE INDEX "SellerReply_requestId_createdAt_idx" ON "SellerReply"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "SellerReply_senderId_idx" ON "SellerReply"("senderId");

-- CreateIndex
CREATE INDEX "SellerRequest_senderId_createdAt_idx" ON "SellerRequest"("senderId", "createdAt");

-- CreateIndex
CREATE INDEX "SellerRequest_listingId_idx" ON "SellerRequest"("listingId");

-- AddForeignKey
ALTER TABLE "SellerRequest" ADD CONSTRAINT "SellerRequest_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerRequest" ADD CONSTRAINT "SellerRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerReply" ADD CONSTRAINT "SellerReply_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SellerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerReply" ADD CONSTRAINT "SellerReply_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingViewDay" ADD CONSTRAINT "ListingViewDay_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

