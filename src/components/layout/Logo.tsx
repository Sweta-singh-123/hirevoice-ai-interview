import Link from "next/link";

type LogoSize = "sm" | "md" | "lg";

const sizeStyles: Record<LogoSize, string> = {
  sm: "h-7",
  md: "h-8",
  lg: "h-10",
};

type LogoProps = {
  size?: LogoSize;
  className?: string;
};

export function Logo({ size = "md", className = "" }: LogoProps) {
  return (
    <Link href="/" className={`flex items-center ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Enfec"
        className={`${sizeStyles[size]} w-auto object-contain`}
      />
    </Link>
  );
}
