import type { Metadata } from "next";
import { DeviceCheckClient } from "@/components/interview/DeviceCheckClient";
import { SystemCheckClient } from "@/components/interview/SystemCheckClient";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { getRealInterviewSessionContext } from "@/server/interview-session-context";
import { guardCandidateRoute } from "@/server/candidate-route-guard";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Device Check | ${siteConfig.fullName}`,
  description: "Confirm your microphone and connection before your interview.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function SystemCheckPage({ searchParams }: PageProps) {
  // Redirects to the candidate access page unless a valid, unexpired,
  // interview-scoped candidate session cookie exists. No-op in mock-only mode.
  const interviewId = await guardCandidateRoute();

  const { uid } = await searchParams;
  const dbConfigured = isDatabaseConfigured();

  // Use real device check if database is configured, otherwise mock
  if (dbConfigured && interviewId) {
    const context = await getRealInterviewSessionContext(interviewId, uid);
    return <DeviceCheckClient context={context} interviewId={interviewId} />;
  }

  const context = getInterviewSessionContext(uid);
  return <SystemCheckClient context={context} />;
}
