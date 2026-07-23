import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/Container";
import { Logo } from "./Logo";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface-muted">
      <Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="max-w-sm text-sm text-muted">
            {siteConfig.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
          <Link
            href={siteConfig.staffLoginHref}
            className="transition-colors duration-200 hover:text-foreground"
          >
            Staff Login
          </Link>
          <Link
            href={siteConfig.candidateAccessHref}
            className="transition-colors duration-200 hover:text-foreground"
          >
            Candidate Access
          </Link>
          <span className="text-muted/70">
            &copy; {year} {siteConfig.fullName}
          </span>
        </div>
      </Container>
    </footer>
  );
}
