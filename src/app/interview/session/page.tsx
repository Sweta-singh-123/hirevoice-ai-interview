import type { Metadata } from "next";
import { SessionRoom } from "@/components/interview/SessionRoom";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Session | ${siteConfig.fullName}`,
  description: "Your live AI interview session.",
};

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function SessionPage({ searchParams }: PageProps) {
  const { uid } = await searchParams;
  const context = getInterviewSessionContext(uid);

  return <SessionRoom context={context} />;
}
