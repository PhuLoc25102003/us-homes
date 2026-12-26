-- AlterTable
ALTER TABLE "ClientThread" ADD COLUMN     "hasNews" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SellerRequest" ADD COLUMN     "hasNews" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ThreadRead" (
    "userId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ThreadRead_pkey" PRIMARY KEY ("userId","threadId")
);

-- CreateTable
CREATE TABLE "SellerRequestRead" (
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SellerRequestRead_pkey" PRIMARY KEY ("userId","requestId")
);

-- CreateIndex
CREATE INDEX "ThreadRead_threadId_idx" ON "ThreadRead"("threadId");

-- CreateIndex
CREATE INDEX "SellerRequestRead_requestId_idx" ON "SellerRequestRead"("requestId");

-- AddForeignKey
ALTER TABLE "ThreadRead" ADD CONSTRAINT "ThreadRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThreadRead" ADD CONSTRAINT "ThreadRead_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "ClientThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerRequestRead" ADD CONSTRAINT "SellerRequestRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerRequestRead" ADD CONSTRAINT "SellerRequestRead_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SellerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

