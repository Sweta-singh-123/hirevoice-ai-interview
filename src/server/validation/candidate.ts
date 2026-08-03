import { z } from "zod";

export const addCandidateSchema = z.object({
  fullName: z.string().trim().min(1, { message: "Full name is required." }),
  email: z.string().trim().email({ message: "Enter a valid email address." }),
  phone: z.string().trim().optional(),
  location: z.string().trim().optional(),
  jobId: z.string().uuid({ message: "Select the job this candidate applied to." }),
  experienceSummary: z.string().trim().optional(),
  skills: z.array(z.string()).default([]),
  source: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  password: z.string().trim().min(8, { message: "Password must be at least 8 characters." }).optional(),
});

export type AddCandidateInput = z.infer<typeof addCandidateSchema>;

export const updateApplicationStageSchema = z.object({
  applicationId: z.string().uuid({ message: "Valid application ID required." }),
  newStage: z.enum(["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"], {
    message: "Valid stage required.",
  }),
  notifyCandidate: z.boolean().default(false),
  candidateMessage: z.string().trim().optional(),
});

export type UpdateApplicationStageInput = z.infer<typeof updateApplicationStageSchema>;

export const bulkShortlistSchema = z.object({
  candidateIds: z.array(z.string().uuid()).min(1).max(100),
  jobId: z.string().uuid(),
});

export type BulkShortlistInput = z.infer<typeof bulkShortlistSchema>;

export const bulkRejectSchema = z.object({
  candidateIds: z.array(z.string().uuid()).min(1).max(100),
  jobId: z.string().uuid(),
  reason: z.string().optional(),
});

export type BulkRejectInput = z.infer<typeof bulkRejectSchema>;

export const bulkNextRoundSchema = z.object({
  candidateIds: z.array(z.string().uuid()).min(1).max(100),
  jobId: z.string().uuid(),
});

export type BulkNextRoundInput = z.infer<typeof bulkNextRoundSchema>;

export const recruiterNoteSchema = z.object({
  candidateId: z.string().uuid(),
  evaluationId: z.string().uuid().optional(),
  text: z.string().min(1).max(5000),
});

export type RecruiterNoteInput = z.infer<typeof recruiterNoteSchema>;
