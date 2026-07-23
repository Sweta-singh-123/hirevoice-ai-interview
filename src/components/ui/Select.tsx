import type { SelectHTMLAttributes } from "react";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  error?: boolean;
};

export function Select({ className = "", error = false, children, ...props }: SelectProps) {
  return (
    <select
      className={`h-11 w-full rounded-lg border bg-surface px-4 text-sm text-foreground transition-colors duration-200 focus:outline-none focus:ring-4 ${
        error
          ? "border-brand-400 focus:border-brand-500 focus:ring-brand-500/15"
          : "border-border focus:border-brand-500 focus:ring-brand-500/15"
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
