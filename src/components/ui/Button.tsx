import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "dark" | "danger" | "ghost" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-500 text-white hover:bg-brand-600 hover:-translate-y-0.5 hover:shadow-lg active:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-600 focus-visible:ring-brand-500",
  secondary:
    "bg-surface text-foreground border border-border hover:bg-surface-muted hover:-translate-y-0.5 dark:bg-surface dark:text-foreground dark:border-border dark:hover:bg-surface-muted focus-visible:ring-brand-500",
  outline:
    "border border-border text-foreground hover:bg-surface-muted hover:-translate-y-0.5 dark:border-border dark:hover:bg-surface-muted focus-visible:ring-brand-500",
  dark: "bg-foreground text-white hover:bg-foreground/90 hover:-translate-y-0.5 hover:shadow-lg dark:bg-foreground dark:text-white focus-visible:ring-foreground",
  danger:
    "border border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:-translate-y-0.5 dark:border-brand-600 dark:bg-brand-900/30 dark:text-brand-400 dark:hover:bg-brand-900/50 focus-visible:ring-brand-500",
  ghost:
    "text-foreground/70 hover:bg-surface-muted hover:text-foreground hover:-translate-y-0.5 dark:text-muted dark:hover:bg-surface-muted dark:hover:text-foreground focus-visible:ring-brand-500",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-sm",
  lg: "h-13 px-8 text-base",
};

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  className?: string;
};

type ButtonAsButton = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const styles = `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;

  if ("href" in props && props.href !== undefined) {
    const { href, ...anchorProps } = props as ButtonAsLink;
    return (
      <Link href={href} className={styles} {...anchorProps}>
        {children}
      </Link>
    );
  }

  const buttonProps = props as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button className={styles} {...buttonProps}>
      {children}
    </button>
  );
}
