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
