import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  error?: boolean;
};

export function Input({ className = "", error = false, ...props }: InputProps) {
  return (
    <input
      className={`h-11 w-full rounded-lg border bg-surface px-4 text-sm text-foreground placeholder:text-muted/60 transition-colors duration-200 focus:outline-none focus:ring-4 ${
        error
          ? "border-brand-400 focus:border-brand-500 focus:ring-brand-500/15"
          : "border-border focus:border-brand-500 focus:ring-brand-500/15"
      } ${className}`}
      {...props}
    />
  );
}
