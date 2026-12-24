-- AlterTable
ALTER TABLE "User" ADD COLUMN     "awayCoverId" TEXT;

-- CreateIndex
CREATE INDEX "User_awayCoverId_idx" ON "User"("awayCoverId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_awayCoverId_fkey" FOREIGN KEY ("awayCoverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
