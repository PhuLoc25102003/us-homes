-- AlterTable
ALTER TABLE "AgentProfile" ADD COLUMN     "photoKey" TEXT;

-- AlterTable
ALTER TABLE "ListingPhoto" ADD COLUMN     "storageKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AgentProfile_photoKey_key" ON "AgentProfile"("photoKey");

-- CreateIndex
CREATE UNIQUE INDEX "ListingPhoto_storageKey_key" ON "ListingPhoto"("storageKey");

