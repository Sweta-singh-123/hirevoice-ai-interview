import type { Metadata } from "next";
import { RealSessionRoom } from "@/components/interview/RealSessionRoom";
import { SessionRoom } from "@/components/interview/SessionRoom";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { getRealInterviewSessionContext } from "@/server/interview-session-context";
import { guardCandidateRoute } from "@/server/candidate-route-guard";
import { getInterviewForSession } from "@/server/data/interview-session";
import { isDatabaseConfigured } from "@/server/env";
import { ensureInterviewSetup } from "@/server/interview-setup";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Session | ${siteConfig.fullName}`,
  description: "Your AI interview session.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function SessionPage({ searchParams }: PageProps) {
  // Redirects to the candidate access page unless a valid, unexpired,
  // interview-scoped candidate session cookie exists AND device check
  // has been completed. No-op in mock-only mode.
  const interviewId = await guardCandidateRoute({ requireDeviceCheck: true });

  const { uid } = await searchParams;
  const dbConfigured = isDatabaseConfigured();

  // Load real interview data if database is configured and we have an interview ID
  if (dbConfigured && interviewId) {
    await ensureInterviewSetup(interviewId);
    const interview = await getInterviewForSession(interviewId);

    if (interview?.template?.questions && interview.agent) {
      const context = await getRealInterviewSessionContext(interviewId, uid);
      return (
        <RealSessionRoom
          context={context}
          interviewId={interviewId}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          templateQuestions={interview.template.questions.map((q: any) => ({
            id: q.id,
            order: q.order,
            prompt: q.prompt,
          }))}
          agentName={interview.agent.name}
        />
      );
    }
  }

  // Fall back to mock interview
  return <SessionRoom context={getInterviewSessionContext(uid)} />;
}
