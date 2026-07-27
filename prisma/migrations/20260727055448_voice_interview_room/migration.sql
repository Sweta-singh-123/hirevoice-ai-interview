/*
  Warnings:

  - You are about to drop the column `endedAt` on the `InterviewResponse` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[sessionId,questionId]` on the table `InterviewResponse` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `candidateId` to the `InterviewResponse` table without a default value. This is not possible if the table is not empty.
  - Added the required column `questionOrder` to the `InterviewResponse` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sessionId` to the `InterviewResponse` table without a default value. This is not possible if the table is not empty.
  - Made the column `questionId` on table `InterviewResponse` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "TTSProviderName" AS ENUM ('MOCK', 'COQUI');

-- CreateEnum
CREATE TYPE "InterviewSessionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "InterviewResponseStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "AnswerInputMode" AS ENUM ('TYPED', 'VOICE');

-- AlterEnum
ALTER TYPE "ConsentType" ADD VALUE 'MICROPHONE';

-- DropForeignKey
ALTER TABLE "InterviewResponse" DROP CONSTRAINT "InterviewResponse_questionId_fkey";

-- AlterTable
ALTER TABLE "Interview" ADD COLUMN "agentId" TEXT,
ADD COLUMN "agentVoiceConfigSnapshot" JSONB;

-- AlterTable
ALTER TABLE "InterviewResponse" DROP COLUMN "endedAt",
ADD COLUMN "candidateId" TEXT NOT NULL,
ADD COLUMN "durationSeconds" INTEGER,
ADD COLUMN "inputMode" "AnswerInputMode" NOT NULL DEFAULT 'TYPED',
ADD COLUMN "questionOrder" INTEGER NOT NULL,
ADD COLUMN "sessionId" TEXT NOT NULL,
ADD COLUMN "status" "InterviewResponseStatus" NOT NULL DEFAULT 'IN_PROGRESS',
ADD COLUMN "submittedAt" TIMESTAMP(3),
ALTER COLUMN "questionId" SET NOT NULL;

-- CreateTable
CREATE TABLE "InterviewAgent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewAgent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentVoiceConfig" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "provider" "TTSProviderName" NOT NULL,
    "model" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "speakingRate" DOUBLE PRECISION,
    "pitch" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentVoiceConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "InterviewSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "currentQuestionOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InterviewAgent_organizationId_idx" ON "InterviewAgent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentVoiceConfig_agentId_key" ON "AgentVoiceConfig"("agentId");

-- CreateIndex
CREATE INDEX "InterviewSession_interviewId_idx" ON "InterviewSession"("interviewId");

-- CreateIndex
CREATE INDEX "InterviewSession_candidateId_idx" ON "InterviewSession"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewResponse_sessionId_questionId_key" ON "InterviewResponse"("sessionId", "questionId");

-- AddForeignKey
ALTER TABLE "InterviewAgent" ADD CONSTRAINT "InterviewAgent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVoiceConfig" ADD CONSTRAINT "AgentVoiceConfig_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "InterviewAgent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "InterviewAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewResponse" ADD CONSTRAINT "InterviewResponse_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewResponse" ADD CONSTRAINT "InterviewResponse_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewResponse" ADD CONSTRAINT "InterviewResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "InterviewQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
