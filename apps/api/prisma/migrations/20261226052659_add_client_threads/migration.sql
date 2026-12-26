-- CreateEnum
CREATE TYPE "ReplyMail" AS ENUM ('pending', 'sending', 'sent', 'read', 'failed');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "threadId" TEXT;

-- AlterTable
ALTER TABLE "LeadReply" ADD COLUMN     "mail" "ReplyMail",
ADD COLUMN     "mailedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sharesPhoto" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "ClientThread" (
    "id" TEXT NOT NULL,
    "brokerageId" TEXT,
    "userId" TEXT,
    "email" TEXT,
    "lastAt" TIMESTAMP(3) NOT NULL,
    "clientSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientThread_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientThread_lastAt_id_idx" ON "ClientThread"("lastAt", "id");

-- CreateIndex
CREATE INDEX "ClientThread_brokerageId_idx" ON "ClientThread"("brokerageId");

-- CreateIndex
CREATE INDEX "ClientThread_userId_idx" ON "ClientThread"("userId");

-- CreateIndex
CREATE INDEX "ClientThread_email_idx" ON "ClientThread"("email");

-- CreateIndex
CREATE INDEX "Lead_threadId_createdAt_idx" ON "Lead"("threadId", "createdAt");

-- CreateIndex
CREATE INDEX "LeadReply_mail_idx" ON "LeadReply"("mail");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "ClientThread"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientThread" ADD CONSTRAINT "ClientThread_brokerageId_fkey" FOREIGN KEY ("brokerageId") REFERENCES "Brokerage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientThread" ADD CONSTRAINT "ClientThread_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
