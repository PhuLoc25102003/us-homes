-- CreateTable
CREATE TABLE "SearchGroup" (
    "id" TEXT NOT NULL,
    "inviteHash" TEXT,
    "inviteExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchGroupMember" (
    "userId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchGroupMember_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "SearchGroup_inviteHash_key" ON "SearchGroup"("inviteHash");

-- CreateIndex
CREATE INDEX "SearchGroupMember_groupId_idx" ON "SearchGroupMember"("groupId");

-- AddForeignKey
ALTER TABLE "SearchGroupMember" ADD CONSTRAINT "SearchGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SearchGroupMember" ADD CONSTRAINT "SearchGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SearchGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
