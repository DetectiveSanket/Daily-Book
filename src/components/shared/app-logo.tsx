import Image from "next/image";
import { cn } from "@/lib/utils";

export function AppLogo({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-lg border border-border/70 bg-[#121212] shadow-xs",
        className
      )}
    >
      <Image
        src="/app-logo-72.webp"
        alt="Personal Growth OS logo"
        width={size}
        height={size}
        unoptimized
        loading="eager"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
