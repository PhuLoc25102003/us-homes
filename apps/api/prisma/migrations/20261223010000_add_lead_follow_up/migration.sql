-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('new', 'contacted', 'closed');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" "LeadStatus" NOT NULL DEFAULT 'new';

-- AlterTable
ALTER TABLE "SellerRequest" ADD COLUMN     "note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" "LeadStatus" NOT NULL DEFAULT 'new';

