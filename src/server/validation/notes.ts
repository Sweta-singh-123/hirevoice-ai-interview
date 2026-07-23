import { z } from "zod";

export const saveRecruiterNoteSchema = z
  .object({
    text: z.string().trim().min(1, { message: "Note text is required." }),
    evaluationId: z.string().uuid().optional(),
    candidateId: z.string().uuid().optional(),
  })
  .refine((data) => Boolean(data.evaluationId) || Boolean(data.candidateId), {
    message: "A note must be attached to a report or a candidate.",
  });

export type SaveRecruiterNoteInput = z.infer<typeof saveRecruiterNoteSchema>;
