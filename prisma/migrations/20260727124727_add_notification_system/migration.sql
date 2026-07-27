-- CreateEnum
CREATE TYPE "EmailLogStatus" AS ENUM ('QUEUED', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "NotificationRecipientType" AS ENUM ('CANDIDATE', 'STAFF');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('INTERVIEW_ASSIGNED', 'INTERVIEW_RESCHEDULED', 'INTERVIEW_STARTING_SOON', 'INTERVIEW_CANCELLED', 'INTERVIEW_COMPLETED', 'STATUS_UPDATED', 'NEXT_ROUND_INVITATION', 'CANDIDATE_STARTED_INTERVIEW', 'CANDIDATE_COMPLETED_INTERVIEW', 'EVALUATION_COMPLETED', 'EVALUATION_FAILED', 'CANDIDATE_REQUIRES_REVIEW', 'INTERVIEW_EXPIRED', 'EMAIL_DELIVERY_FAILED');

-- AlterEnum
ALTER TYPE "TTSProviderName" ADD VALUE 'KOKORO';

-- AlterTable
ALTER TABLE "Interview" ADD COLUMN     "deviceCheckCompletedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CandidateLoginChallenge" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateLoginChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateSession" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recipientType" "NotificationRecipientType" NOT NULL,
    "recipientCandidateId" TEXT,
    "recipientUserId" TEXT,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "actionUrl" TEXT,
    "relatedInterviewId" TEXT,
    "relatedCandidateId" TEXT,
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateInvitationToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateInvitationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailLog" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" "EmailLogStatus" NOT NULL DEFAULT 'SENT',
    "providerMessageId" TEXT,
    "interviewId" TEXT,
    "candidateId" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CandidateLoginChallenge_candidateId_idx" ON "CandidateLoginChallenge"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateLoginChallenge_expiresAt_idx" ON "CandidateLoginChallenge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateSession_tokenHash_key" ON "CandidateSession"("tokenHash");

-- CreateIndex
CREATE INDEX "CandidateSession_candidateId_idx" ON "CandidateSession"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateSession_expiresAt_idx" ON "CandidateSession"("expiresAt");

-- CreateIndex
CREATE INDEX "Notification_organizationId_idx" ON "Notification"("organizationId");

-- CreateIndex
CREATE INDEX "Notification_recipientCandidateId_idx" ON "Notification"("recipientCandidateId");

-- CreateIndex
CREATE INDEX "Notification_recipientUserId_idx" ON "Notification"("recipientUserId");

-- CreateIndex
CREATE INDEX "Notification_readAt_idx" ON "Notification"("readAt");

-- CreateIndex
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");

-- CreateIndex
CREATE INDEX "Notification_recipientType_idx" ON "Notification"("recipientType");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateInvitationToken_tokenHash_key" ON "CandidateInvitationToken"("tokenHash");

-- CreateIndex
CREATE INDEX "CandidateInvitationToken_tokenHash_idx" ON "CandidateInvitationToken"("tokenHash");

-- CreateIndex
CREATE INDEX "CandidateInvitationToken_interviewId_idx" ON "CandidateInvitationToken"("interviewId");

-- CreateIndex
CREATE INDEX "CandidateInvitationToken_candidateId_idx" ON "CandidateInvitationToken"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateInvitationToken_expiresAt_idx" ON "CandidateInvitationToken"("expiresAt");

-- CreateIndex
CREATE INDEX "EmailLog_recipient_idx" ON "EmailLog"("recipient");

-- CreateIndex
CREATE INDEX "EmailLog_interviewId_idx" ON "EmailLog"("interviewId");

-- CreateIndex
CREATE INDEX "EmailLog_candidateId_idx" ON "EmailLog"("candidateId");

-- CreateIndex
CREATE INDEX "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");

-- AddForeignKey
ALTER TABLE "CandidateLoginChallenge" ADD CONSTRAINT "CandidateLoginChallenge_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateSession" ADD CONSTRAINT "CandidateSession_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientCandidateId_fkey" FOREIGN KEY ("recipientCandidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_relatedInterviewId_fkey" FOREIGN KEY ("relatedInterviewId") REFERENCES "Interview"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateInvitationToken" ADD CONSTRAINT "CandidateInvitationToken_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateInvitationToken" ADD CONSTRAINT "CandidateInvitationToken_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
