-- CreateEnum
CREATE TYPE "HomeOpinion" AS ENUM ('liked', 'passed');

-- CreateTable
CREATE TABLE "HomeSet" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "openedAt" TIMESTAMP(3),
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HomeSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeSetItem" (
    "setId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "opinion" "HomeOpinion",

    CONSTRAINT "HomeSetItem_pkey" PRIMARY KEY ("setId","listingId")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeSet_tokenHash_key" ON "HomeSet"("tokenHash");

-- CreateIndex
CREATE INDEX "HomeSet_leadId_createdAt_idx" ON "HomeSet"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "HomeSetItem_listingId_idx" ON "HomeSetItem"("listingId");

-- CreateIndex
CREATE INDEX "Lead_email_idx" ON "Lead"("email");

-- CreateIndex
CREATE INDEX "Lead_phone_idx" ON "Lead"("phone");

-- AddForeignKey
ALTER TABLE "HomeSet" ADD CONSTRAINT "HomeSet_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSetItem" ADD CONSTRAINT "HomeSetItem_setId_fkey" FOREIGN KEY ("setId") REFERENCES "HomeSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSetItem" ADD CONSTRAINT "HomeSetItem_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

