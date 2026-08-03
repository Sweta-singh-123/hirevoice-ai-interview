import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  interactive?: boolean;
};

export function Card({ className = "", children, interactive = false, ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-border bg-white dark:bg-surface p-6 shadow-sm dark:shadow-sm transition-all duration-200 ${
        interactive
          ? "hover:-translate-y-1 hover:shadow-md hover:border-border dark:hover:shadow-lg dark:hover:border-border"
          : ""
      } dark:border-border dark:text-foreground ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
