import type { HTMLAttributes, ReactNode } from "react";

export type BadgeVariant = "brand" | "success" | "warning" | "neutral" | "dark";

const variantStyles: Record<BadgeVariant, string> = {
  brand: "border-brand-200 bg-brand-50 text-brand-700",
  success: "border-green-200 bg-green-50 text-green-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  neutral: "border-border bg-surface-muted text-muted",
  dark: "border-foreground/10 bg-foreground text-white",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
