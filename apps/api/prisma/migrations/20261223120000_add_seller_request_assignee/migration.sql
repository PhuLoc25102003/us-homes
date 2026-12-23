-- AlterTable
ALTER TABLE "SellerRequest" ADD COLUMN "assignedAgentId" TEXT;

-- CreateIndex
CREATE INDEX "SellerRequest_assignedAgentId_createdAt_idx" ON "SellerRequest"("assignedAgentId", "createdAt");

-- AddForeignKey
ALTER TABLE "SellerRequest" ADD CONSTRAINT "SellerRequest_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
