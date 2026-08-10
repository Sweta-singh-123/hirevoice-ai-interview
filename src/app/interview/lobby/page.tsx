import type { Metadata } from "next";
import { LobbyClient } from "@/components/interview/LobbyClient";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { getRealInterviewSessionContext } from "@/server/interview-session-context";
import { guardCandidateRoute } from "@/server/candidate-route-guard";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Lobby | ${siteConfig.fullName}`,
  description: "Review your interview details before you begin.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function LobbyPage({ searchParams }: PageProps) {
  // Redirects to the candidate access page unless a valid, unexpired,
  // interview-scoped candidate session cookie exists AND device check
  // has been completed. A completed interview is not re-enterable here.
  // No-op in mock-only mode. Returns the real interviewId the session cookie
  // is signed for — the single source of truth, not the uid query param.
  const guardedInterviewId = await guardCandidateRoute({ requireDeviceCheck: true });

  const { uid } = await searchParams;
  const dbConfigured = isDatabaseConfigured();
  const interviewId = guardedInterviewId ?? undefined;

  const context = dbConfigured
    ? await getRealInterviewSessionContext(interviewId, uid)
    : getInterviewSessionContext(uid);

  return <LobbyClient context={context} interviewId={interviewId} dbConfigured={dbConfigured} />;
}
