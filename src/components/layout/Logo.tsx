import Link from "next/link";

type LogoSize = "sm" | "md" | "lg" | "xl" | "2xl";

const sizeStyles: Record<LogoSize, string> = {
  sm: "h-8",
  md: "h-10",
  lg: "h-12",
  xl: "h-14",
  "2xl": "h-16",
};

type LogoProps = {
  size?: LogoSize;
  className?: string;
};

export function Logo({ size = "md", className = "" }: LogoProps) {
  return (
    <Link href="/" className={`inline-flex items-center ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="HireVoice"
        className={`${sizeStyles[size]} w-auto object-contain transition-transform duration-200 hover:scale-105`}
      />
    </Link>
  );
}
