import { z } from "zod";

export const saveHumanDecisionSchema = z.object({
  evaluationId: z.string().uuid(),
  decision: z.enum([
    "ADVANCE_TO_NEXT_ROUND",
    "HOLD",
    "REQUEST_ADDITIONAL_ASSESSMENT",
    "NOT_SELECTED",
    "HIRED",
  ]),
  rationale: z.string().trim().optional(),
  isOverride: z.boolean().default(false),
  overrideReason: z.string().trim().optional(),
});

export type SaveHumanDecisionInput = z.infer<typeof saveHumanDecisionSchema>;
