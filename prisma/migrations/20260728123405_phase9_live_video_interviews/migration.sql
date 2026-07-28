-- CreateEnum
CREATE TYPE "LiveVideoRoomStatus" AS ENUM ('CREATED', 'WAITING', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LiveVideoParticipantRole" AS ENUM ('RECRUITER', 'CANDIDATE');

-- CreateEnum
CREATE TYPE "LiveVideoAttendanceOutcome" AS ENUM ('ATTENDED', 'NO_SHOW', 'CANCELLED', 'TECHNICAL_FAILURE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "InterviewType" ADD VALUE 'AI_VOICE';
ALTER TYPE "InterviewType" ADD VALUE 'LIVE_VIDEO';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'LIVE_INTERVIEW_INVITATION';
ALTER TYPE "NotificationType" ADD VALUE 'LIVE_INTERVIEW_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE 'LIVE_INTERVIEW_STARTING_SOON';
ALTER TYPE "NotificationType" ADD VALUE 'LIVE_INTERVIEW_COMPLETED';

-- CreateTable
CREATE TABLE "LiveVideoRoom" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "liveroomId" TEXT,
    "status" "LiveVideoRoomStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "LiveVideoRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveVideoParticipant" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "candidateId" TEXT,
    "role" "LiveVideoParticipantRole" NOT NULL,
    "identity" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),
    "disconnectReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveVideoParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveVideoAttendance" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recruiterOutcome" "LiveVideoAttendanceOutcome" NOT NULL DEFAULT 'NO_SHOW',
    "candidateOutcome" "LiveVideoAttendanceOutcome" NOT NULL DEFAULT 'NO_SHOW',
    "recruiterJoinedAt" TIMESTAMP(3),
    "candidateJoinedAt" TIMESTAMP(3),
    "recruiterLeftAt" TIMESTAMP(3),
    "candidateLeftAt" TIMESTAMP(3),
    "sessionDuration" INTEGER,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveVideoAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LiveVideoRoom_interviewId_key" ON "LiveVideoRoom"("interviewId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveVideoRoom_liveroomId_key" ON "LiveVideoRoom"("liveroomId");

-- CreateIndex
CREATE INDEX "LiveVideoRoom_interviewId_idx" ON "LiveVideoRoom"("interviewId");

-- CreateIndex
CREATE INDEX "LiveVideoRoom_organizationId_idx" ON "LiveVideoRoom"("organizationId");

-- CreateIndex
CREATE INDEX "LiveVideoRoom_status_idx" ON "LiveVideoRoom"("status");

-- CreateIndex
CREATE INDEX "LiveVideoParticipant_roomId_idx" ON "LiveVideoParticipant"("roomId");

-- CreateIndex
CREATE INDEX "LiveVideoParticipant_organizationId_idx" ON "LiveVideoParticipant"("organizationId");

-- CreateIndex
CREATE INDEX "LiveVideoParticipant_userId_idx" ON "LiveVideoParticipant"("userId");

-- CreateIndex
CREATE INDEX "LiveVideoParticipant_candidateId_idx" ON "LiveVideoParticipant"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveVideoAttendance_roomId_key" ON "LiveVideoAttendance"("roomId");

-- CreateIndex
CREATE INDEX "LiveVideoAttendance_roomId_idx" ON "LiveVideoAttendance"("roomId");

-- CreateIndex
CREATE INDEX "LiveVideoAttendance_organizationId_idx" ON "LiveVideoAttendance"("organizationId");

-- CreateIndex
CREATE INDEX "LiveVideoAttendance_createdAt_idx" ON "LiveVideoAttendance"("createdAt");

-- AddForeignKey
ALTER TABLE "LiveVideoRoom" ADD CONSTRAINT "LiveVideoRoom_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoRoom" ADD CONSTRAINT "LiveVideoRoom_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoParticipant" ADD CONSTRAINT "LiveVideoParticipant_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveVideoRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoParticipant" ADD CONSTRAINT "LiveVideoParticipant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoParticipant" ADD CONSTRAINT "LiveVideoParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoParticipant" ADD CONSTRAINT "LiveVideoParticipant_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoAttendance" ADD CONSTRAINT "LiveVideoAttendance_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveVideoRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveVideoAttendance" ADD CONSTRAINT "LiveVideoAttendance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
