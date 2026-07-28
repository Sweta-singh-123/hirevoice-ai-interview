-- Phase 7: Hiring Workflow Automation
-- Add Offer model, candidate-visible status, and workflow tracking

-- Create OfferStatus enum type
CREATE TYPE "OfferStatus" AS ENUM (
  'PREPARATION',
  'SENT',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'WITHDRAWN'
);

-- Create CandidateVisibleStatus enum type
CREATE TYPE "CandidateVisibleStatus" AS ENUM (
  'APPLICATION_RECEIVED',
  'UNDER_REVIEW',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED_FOR_NEXT_ROUND',
  'OFFER_IN_PROGRESS',
  'OFFER_SENT',
  'HIRED',
  'NOT_SELECTED',
  'WITHDRAWN'
);

-- Add candidateVisibleStatus column to CandidateJobApplication
ALTER TABLE "CandidateJobApplication"
ADD COLUMN "candidateVisibleStatus" "CandidateVisibleStatus",
ADD COLUMN "candidateVisibleStatusUpdatedAt" TIMESTAMP(3),
ADD COLUMN "candidateVisibleStatusPublishedAt" TIMESTAMP(3);

-- Create Offer model table
CREATE TABLE "Offer" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "candidateId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "status" "OfferStatus" NOT NULL DEFAULT 'PREPARATION',
  "sentAt" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "responseDate" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "updatedById" TEXT NOT NULL,
  "notes" TEXT,
  "isPublic" BOOLEAN NOT NULL DEFAULT false,
  "publicMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Offer_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate" ("id"),
  CONSTRAINT "Offer_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id"),
  CONSTRAINT "Offer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id"),
  CONSTRAINT "Offer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id"),
  CONSTRAINT "Offer_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id"),
  CONSTRAINT "Offer_unique_candidate_job" UNIQUE("candidateId", "jobId")
);

-- Create indexes for Offer
CREATE INDEX "Offer_organizationId_idx" ON "Offer"("organizationId");
CREATE INDEX "Offer_candidateId_idx" ON "Offer"("candidateId");
CREATE INDEX "Offer_jobId_idx" ON "Offer"("jobId");
CREATE INDEX "Offer_status_idx" ON "Offer"("status");
CREATE INDEX "Offer_createdAt_idx" ON "Offer"("createdAt");

-- Create OfferStatusHistory for audit trail
CREATE TABLE "OfferStatusHistory" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "offerId" TEXT NOT NULL,
  "fromStatus" "OfferStatus",
  "toStatus" "OfferStatus" NOT NULL,
  "changedById" TEXT NOT NULL,
  "reason" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "OfferStatusHistory_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE,
  CONSTRAINT "OfferStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User" ("id")
);

CREATE INDEX "OfferStatusHistory_offerId_idx" ON "OfferStatusHistory"("offerId");
CREATE INDEX "OfferStatusHistory_createdAt_idx" ON "OfferStatusHistory"("createdAt");

-- Create CandidateStatusHistory for audit trail
CREATE TABLE "CandidateStatusHistory" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "applicationId" TEXT NOT NULL,
  "fromStatus" "CandidateVisibleStatus",
  "toStatus" "CandidateVisibleStatus" NOT NULL,
  "publishedBy" TEXT NOT NULL,
  "message" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CandidateStatusHistory_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "CandidateJobApplication" ("id") ON DELETE CASCADE,
  CONSTRAINT "CandidateStatusHistory_publishedBy_fkey" FOREIGN KEY ("publishedBy") REFERENCES "User" ("id")
);

CREATE INDEX "CandidateStatusHistory_applicationId_idx" ON "CandidateStatusHistory"("applicationId");
CREATE INDEX "CandidateStatusHistory_createdAt_idx" ON "CandidateStatusHistory"("createdAt");

-- Add indexes for new columns on CandidateJobApplication
CREATE INDEX "CandidateJobApplication_candidateVisibleStatus_idx" ON "CandidateJobApplication"("candidateVisibleStatus");
CREATE INDEX "CandidateJobApplication_candidateVisibleStatusPublishedAt_idx" ON "CandidateJobApplication"("candidateVisibleStatusPublishedAt");
