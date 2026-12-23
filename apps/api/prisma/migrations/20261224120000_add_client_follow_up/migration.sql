-- CreateEnum
CREATE TYPE "TourReply" AS ENUM ('waiting', 'accepted', 'declined');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "locale" TEXT,
ADD COLUMN     "remindOn" DATE,
ADD COLUMN     "tourReply" "TourReply" NOT NULL DEFAULT 'waiting',
ADD COLUMN     "tourReplyNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tourStartsAt" TIMESTAMP(3),
ADD COLUMN     "tourTimeZone" TEXT,
ADD COLUMN     "tourTokenHash" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- AlterTable
ALTER TABLE "SellerRequest" ADD COLUMN     "remindOn" DATE;

-- CreateIndex
CREATE UNIQUE INDEX "Lead_tourTokenHash_key" ON "Lead"("tourTokenHash");

