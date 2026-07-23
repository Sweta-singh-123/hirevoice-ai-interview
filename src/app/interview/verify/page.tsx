import type { Metadata } from "next";
import { VerifyClient } from "@/components/interview/VerifyClient";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Verify Access | ${siteConfig.fullName}`,
  description: "Verify your identity to continue to your interview.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string; challengeId?: string }>;
};

export default async function VerifyPage({ searchParams }: PageProps) {
  const { uid, challengeId } = await searchParams;
  const context = getInterviewSessionContext(uid);

  return (
    <VerifyClient
      context={context}
      challengeId={challengeId}
      dbConfigured={isDatabaseConfigured()}
    />
  );
}
