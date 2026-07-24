import type { Metadata } from "next";
import { SystemCheckClient } from "@/components/interview/SystemCheckClient";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { guardCandidateRoute } from "@/server/candidate-route-guard";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `System Check | ${siteConfig.fullName}`,
  description: "Confirm your microphone, camera, and connection before your interview.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function SystemCheckPage({ searchParams }: PageProps) {
  // Redirects to the candidate access page unless a valid, unexpired,
  // interview-scoped candidate session cookie exists. No-op in mock-only mode.
  await guardCandidateRoute();

  const { uid } = await searchParams;
  const context = getInterviewSessionContext(uid);

  return <SystemCheckClient context={context} />;
}
