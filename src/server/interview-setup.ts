import "server-only";
import { db } from "@/server/db";

const DEFAULT_TEMPLATE = "Default Interview";
const DEFAULT_QUESTIONS = [
  { prompt: "Tell me about yourself and why this role interests you.", competencyTag: "Communication" },
  { prompt: "Describe a project you are proud of. What was your part in it?", competencyTag: "Ownership" },
  { prompt: "Tell me about a difficult problem you faced. How did you solve it?", competencyTag: "Problem solving" },
  { prompt: "How do you handle feedback that you disagree with?", competencyTag: "Collaboration" },
  { prompt: "What would you like to achieve in your first three months?", competencyTag: "Motivation" },
];

/** Gives an interview the questions and agent the live room needs, if it was saved without them. */
export async function ensureInterviewSetup(interviewId: string): Promise<void> {
  const interview = await db.interview.findUnique({ where: { id: interviewId } });
  if (!interview || (interview.templateId && interview.agentId)) return;

  const { organizationId } = interview;
  const template =
    (await db.interviewTemplate.findFirst({ where: { name: DEFAULT_TEMPLATE } })) ??
    (await db.interviewTemplate.create({
      data: {
        name: DEFAULT_TEMPLATE,
        // order is zero-based: the live room matches it to the question index.
        questions: { create: DEFAULT_QUESTIONS.map((q, order) => ({ ...q, order })) },
      },
    }));
  const agent =
    (await db.interviewAgent.findFirst({ where: { organizationId, name: "Default AI Agent" } })) ??
    (await db.interviewAgent.create({ data: { organizationId, name: "Default AI Agent" } }));

  await db.interview.update({
    where: { id: interviewId },
    data: { templateId: interview.templateId ?? template.id, agentId: interview.agentId ?? agent.id },
  });
}
