import type { HTMLAttributes, ReactNode } from "react";

export type BadgeVariant = "brand" | "success" | "warning" | "neutral" | "dark" | "error";

const variantStyles: Record<BadgeVariant, string> = {
  brand: "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-600 dark:bg-brand-900/30 dark:text-brand-400",
  success: "border-green-200 bg-green-50 text-green-700 dark:border-green-600 dark:bg-green-900/30 dark:text-green-400",
  warning: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
  error: "border-red-200 bg-red-50 text-red-700 dark:border-red-600 dark:bg-red-900/30 dark:text-red-400",
  neutral: "border-border bg-surface-muted text-muted dark:border-border dark:bg-surface-muted dark:text-muted",
  dark: "border-foreground/10 bg-foreground text-white dark:border-border dark:bg-foreground dark:text-white",
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  variant?: BadgeVariant;
};

export function Badge({
  className = "",
  variant = "brand",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-200 ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
