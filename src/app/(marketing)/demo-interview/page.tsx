import type { Metadata } from "next";
import { PracticeInterview } from "@/components/interview/PracticeInterview";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Practice Interview | ${siteConfig.fullName}`,
  description: "Try a short voice interview in your browser.",
};

export default function DemoInterviewPage() {
  return <PracticeInterview />;
}
