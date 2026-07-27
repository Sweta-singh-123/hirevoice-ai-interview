"use client";

import Link from "next/link";
import { useState } from "react";
import { logout } from "@/server/actions/candidate-auth";
import { Button } from "@/components/ui/Button";
import { NotificationBell } from "./NotificationBell";

interface CandidateShellProps {
  candidateName: string;
  children: React.ReactNode;
}

export function CandidateShell({ candidateName, children }: CandidateShellProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      window.location.href = "/candidate/login";
    } catch (error) {
      console.error("Logout failed:", error);
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <Link href="/candidate/dashboard" className="flex items-center gap-2 font-bold text-lg">
              <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center text-white font-bold">
                E
              </div>
              <span className="hidden sm:inline">Enfec</span>
            </Link>

            {/* Navigation */}
            <nav className="hidden md:flex items-center gap-8">
              <Link
                href="/candidate/dashboard"
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Dashboard
              </Link>
              <Link
                href="/candidate/interviews"
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Interviews
              </Link>
            </nav>

            {/* User Menu */}
            <div className="flex items-center gap-4">
              <NotificationBell />
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {candidateName}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Candidate
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={isLoggingOut}
                onClick={handleLogout}
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center text-xs text-slate-600 dark:text-slate-400">
          <p>© 2026 Enfec Solutions. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
