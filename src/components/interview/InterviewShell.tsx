"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function InterviewShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background dark:bg-background">
      <header className="border-b border-border bg-surface px-4 py-5 shadow-sm sm:px-6 dark:border-border dark:bg-surface dark:shadow-md">
        <div className="flex items-center justify-between">
          <Logo size="lg" />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 flex-col dark:bg-background">{children}</main>
    </div>
  );
}
