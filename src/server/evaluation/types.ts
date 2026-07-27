import { z } from "zod";

export enum EvaluationCompletionStatus {
  COMPLETED = "COMPLETED",
  INCOMPLETE = "INCOMPLETE",
  FAILED = "FAILED",
}

export enum AiRecommendationType {
  STRONGLY_RECOMMENDED = "STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW",
  RECOMMENDED = "RECOMMENDED_FOR_HUMAN_REVIEW",
  ADDITIONAL_REVIEW = "ADDITIONAL_REVIEW_REQUIRED",
  INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE",
  INCOMPLETE = "INTERVIEW_INCOMPLETE",
}

// Scoring schema: 0-10 scale
export const evaluationOutputSchema = z.object({
  overallScore: z.number().min(0).max(10).describe("Overall score on 0-10 scale"),
  recommendation: z
    .enum([
      AiRecommendationType.STRONGLY_RECOMMENDED,
      AiRecommendationType.RECOMMENDED,
      AiRecommendationType.ADDITIONAL_REVIEW,
      AiRecommendationType.INSUFFICIENT_EVIDENCE,
      AiRecommendationType.INCOMPLETE,
    ])
    .describe("AI recommendation based on evidence"),
  strengths: z
    .array(z.string())
    .describe("List of candidate strengths demonstrated in the interview"),
  clarificationAreas: z
    .array(z.string())
    .describe("Areas where more information would be helpful"),
  missingEvidence: z
    .array(z.string())
    .describe("Competencies or skills not addressed due to incomplete interview"),
  competencies: z
    .array(
      z.object({
        name: z.string().describe("Competency name (e.g., Problem Solving, Communication)"),
        score: z
          .number()
          .min(0)
          .max(10)
          .nullable()
          .describe("Score on 0-10 scale, or null if insufficient evidence"),
        evidence: z.array(z.string()).describe("Specific evidence from the interview transcript"),
      }),
    )
    .describe("Per-competency breakdown with evidence"),
});

export type EvaluationOutput = z.infer<typeof evaluationOutputSchema>;

export interface InterviewEvaluationInput {
  interviewId: string;
  candidateId: string;
  jobId: string;
  jobTitle: string;
  jobDescription: string;
  candidateName: string;
  templateName: string;
  questions: Array<{
    order: number;
    prompt: string;
    competencyTag: string | null | undefined;
  }>;
  answers: Array<{
    questionOrder: number;
    questionPrompt: string;
    answerText: string | null;
    inputMode: "TYPED" | "VOICE";
    submittedAt?: Date;
  }>;
  interviewDurationSeconds?: number;
  completedAt?: Date;
}

export class EvaluationError extends Error {
  constructor(
    public code: string,
    public message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "EvaluationError";
  }
}
