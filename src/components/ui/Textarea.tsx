import type { TextareaHTMLAttributes } from "react";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  error?: boolean;
};

export function Textarea({ className = "", error = false, ...props }: TextareaProps) {
  return (
    <textarea
      className={`w-full rounded-lg border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background dark:bg-surface dark:text-foreground dark:border-border dark:placeholder:text-muted ${
        error
          ? "border-brand-400 focus:border-brand-500 focus:ring-brand-500/30 dark:border-brand-600 dark:focus:ring-brand-500/50"
          : "border-border focus:border-brand-500 focus:ring-brand-500/30 dark:border-border dark:focus:border-brand-500 dark:focus:ring-brand-500/50"
      } ${className}`}
      {...props}
    />
  );
}
