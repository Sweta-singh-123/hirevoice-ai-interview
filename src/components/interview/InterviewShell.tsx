import type { ReactNode } from "react";
import { Logo } from "@/components/layout/Logo";

export function InterviewShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-border px-4 py-4 sm:px-6">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
