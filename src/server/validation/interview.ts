import { z } from "zod";

export const scheduleInterviewSchema = z.object({
  candidateId: z.string().uuid({ message: "Select a candidate." }),
  jobId: z.string().uuid({ message: "Select a job." }),
  interviewType: z.enum(["HR_SCREENING", "TECHNICAL", "SYSTEM_DESIGN", "BEHAVIORAL", "FINAL_ROUND"]),
  templateId: z.string().uuid().optional(),
  interviewerId: z.string().uuid({ message: "Select a recruiter or interviewer." }),
  scheduledAt: z.coerce.date({ message: "Select a valid date and time." }),
  timezone: z.string().trim().optional(),
  durationMinutes: z.number().int().min(5).default(45),
  language: z.string().trim().default("English"),
  expiryDate: z.coerce.date().optional(),
  instructions: z.string().trim().optional(),
  recordingEnabled: z.boolean().default(true),
});

export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export const searchInterviewsSchema = z.object({
  query: z.string().trim().optional(),
  status: z
    .enum(["NOT_SCHEDULED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "EXPIRED"])
    .optional(),
});

export type SearchInterviewsInput = z.infer<typeof searchInterviewsSchema>;

export const saveInterviewAnswerSchema = z.object({
  interviewId: z.string().uuid(),
  sessionId: z.string().uuid(),
  questionId: z.string().uuid(),
  questionOrder: z.number().int().nonnegative(),
  answerText: z.string().trim(),
  inputMode: z.enum(["TYPED", "VOICE"]).optional(),
  startedAt: z.coerce.date(),
  submittedAt: z.coerce.date(),
  durationSeconds: z.number().int().nonnegative().optional(),
});

export type SaveInterviewAnswerInput = z.infer<typeof saveInterviewAnswerSchema>;

export const rescheduleInterviewSchema = z.object({
  interviewId: z.string().uuid({ message: "Invalid interview ID." }),
  newScheduledAt: z.coerce.date({ message: "Select a valid date and time." }),
  timezone: z.string().trim().optional(),
  durationMinutes: z.number().int().min(5).optional(),
});

export type RescheduleInterviewInput = z.infer<typeof rescheduleInterviewSchema>;

export const cancelInterviewSchema = z.object({
  interviewId: z.string().uuid({ message: "Invalid interview ID." }),
  reason: z.string().trim().optional(),
});

export type CancelInterviewInput = z.infer<typeof cancelInterviewSchema>;
