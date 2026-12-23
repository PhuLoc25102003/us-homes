-- CreateEnum
CREATE TYPE "LeadOutcome" AS ENUM ('bought', 'bought_elsewhere', 'price', 'financing', 'stopped_looking', 'no_reply', 'other');

-- AlterTable
ALTER TABLE "Brokerage" ADD COLUMN     "autoAssign" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "outcome" "LeadOutcome";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "awayUntil" DATE;

