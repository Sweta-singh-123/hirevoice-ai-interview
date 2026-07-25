"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { dashboardNav, siteConfig } from "@/config/site";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import type { ReactNode } from "react";

function getInitials(name?: string | null): string {
  if (!name) return "RH";
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const permissions = session?.user.permissions ?? [];

  return (
    <nav className="flex flex-col gap-1">
      {dashboardNav
        .filter((link) => !link.permission || permissions.includes(link.permission))
        .map((link) => {
          const isActive =
            link.href === "/dashboard"
              ? pathname === link.href
              : pathname.startsWith(link.href);

          if (link.disabled) {
            return (
              <span
                key={link.href}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-muted/50"
              >
                {link.label}
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Soon
                </span>
              </span>
            );
          }

          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              className={`rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${
                isActive
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-transparent text-foreground/70 hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
    </nav>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { data: session } = useSession();

  return (
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      <header className="flex h-16 items-center justify-between border-b border-border px-4 sm:px-6 lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-expanded={isMenuOpen}
          aria-label="Toggle dashboard menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-foreground"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.75}
            stroke="currentColor"
            className="h-6 w-6"
          >
            {isMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
            )}
          </svg>
        </button>
      </header>

      {isMenuOpen ? (
        <div className="border-b border-border px-4 py-4 sm:px-6 lg:hidden">
          <SidebarLinks onNavigate={() => setIsMenuOpen(false)} />
          {session?.user ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-start px-3"
              onClick={() => void signOut({ callbackUrl: "/" })}
            >
              Sign out ({session.user.name})
            </Button>
          ) : null}
        </div>
      ) : null}

      <aside className="hidden w-64 shrink-0 border-r border-border px-4 py-6 lg:flex lg:flex-col lg:gap-8">
        <div className="px-2">
          <Logo />
        </div>
        <SidebarLinks />
        <div className="mt-auto flex flex-col gap-3 px-2">
          <Button href="/" variant="ghost" size="sm" className="justify-start px-2">
            ← Back to site
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <div className="hidden h-16 items-center justify-end gap-4 border-b border-border px-8 lg:flex">
          <Button href={siteConfig.newInterviewHref} variant="primary" size="sm">
            New Interview
          </Button>
          {session?.user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted">{session.user.name}</span>
              <button
                type="button"
                title="Sign out"
                onClick={() => void signOut({ callbackUrl: "/" })}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted text-sm font-medium text-foreground transition-colors duration-200 hover:bg-border"
              >
                {getInitials(session.user.name)}
              </button>
            </div>
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted text-sm font-medium text-foreground">
              RH
            </span>
          )}
        </div>
        <main className="flex-1 bg-white px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
