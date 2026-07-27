import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  error?: boolean;
};

export function Input({ className = "", error = false, ...props }: InputProps) {
  return (
    <input
      className={`h-11 w-full rounded-lg border bg-surface px-4 text-sm text-foreground placeholder:text-muted/60 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background dark:bg-surface dark:text-foreground dark:border-border dark:placeholder:text-muted ${
        error
          ? "border-brand-400 focus:border-brand-500 focus:ring-brand-500/30 dark:border-brand-600 dark:focus:ring-brand-500/50"
          : "border-border focus:border-brand-500 focus:ring-brand-500/30 dark:border-border dark:focus:border-brand-500 dark:focus:ring-brand-500/50"
      } ${className}`}
      {...props}
    />
  );
}
