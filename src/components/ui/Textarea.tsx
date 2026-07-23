import type { TextareaHTMLAttributes } from "react";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  error?: boolean;
};

export function Textarea({ className = "", error = false, ...props }: TextareaProps) {
  return (
    <textarea
      className={`w-full rounded-lg border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 transition-colors duration-200 focus:outline-none focus:ring-4 ${
        error
          ? "border-brand-400 focus:border-brand-500 focus:ring-brand-500/15"
          : "border-border focus:border-brand-500 focus:ring-brand-500/15"
      } ${className}`}
      {...props}
    />
  );
}
