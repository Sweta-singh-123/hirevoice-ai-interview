import { InterviewShell } from "@/components/interview/InterviewShell";

export default function InterviewLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <InterviewShell>{children}</InterviewShell>;
}
