import type { ElementType, HTMLAttributes, ReactNode } from "react";

type ContainerProps = HTMLAttributes<HTMLDivElement> & {
  as?: ElementType;
  children: ReactNode;
};

export function Container({
  as: Tag = "div",
  className = "",
  children,
  ...props
}: ContainerProps) {
  return (
    <Tag
      className={`mx-auto w-full max-w-6xl px-6 sm:px-8 lg:px-10 ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
