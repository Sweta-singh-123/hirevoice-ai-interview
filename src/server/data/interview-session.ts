import { db } from "@/server/db";

export async function getInterviewForSession(interviewId: string) {
  return db.interview.findFirst({
    where: { id: interviewId, deletedAt: null },
    include: {
      template: {
        include: {
          questions: {
            orderBy: { order: "asc" },
          },
        },
      },
      agent: true,
      application: {
        include: {
          candidate: true,
          job: true,
        },
      },
    },
  });
}

export async function getInterviewSession(sessionId: string) {
  return db.interviewSession.findUnique({
    where: { id: sessionId },
    include: {
      interview: {
        include: {
          template: {
            include: {
              questions: {
                orderBy: { order: "asc" },
              },
            },
          },
          agent: true,
          application: {
            include: {
              candidate: true,
              job: true,
            },
          },
        },
      },
    },
  });
}

export async function getCurrentQuestion(
  sessionId: string,
  interviewId: string,
): Promise<{ id: string; order: number; prompt: string } | null> {
  // Load interview with template and questions
  const interview = await db.interview.findUnique({
    where: { id: interviewId },
    include: {
      template: {
        include: {
          questions: {
            orderBy: { order: "asc" },
          },
        },
      },
    },
  });

  if (!interview?.template?.questions || interview.template.questions.length === 0) {
    return null;
  }

  // Find already-answered questions
  const answered = await db.interviewResponse.findMany({
    where: {
      sessionId,
      status: "SUBMITTED",
    },
    select: { questionId: true },
  });

  const answeredIds = new Set(answered.map((r) => r.questionId));

  // Find first unanswered question
  const current = interview.template.questions.find((q) => !answeredIds.has(q.id));

  return current
    ? {
        id: current.id,
        order: current.order,
        prompt: current.prompt,
      }
    : null;
}
