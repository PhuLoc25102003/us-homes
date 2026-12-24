-- AlterTable
ALTER TABLE "Lead" ADD COLUMN "senderId" TEXT;

-- CreateIndex
CREATE INDEX "Lead_senderId_idx" ON "Lead"("senderId");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
