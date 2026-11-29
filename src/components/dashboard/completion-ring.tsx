import { cn } from "@/lib/utils";

export function CompletionRing({ percentage }: { percentage: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative flex h-16 w-16 shrink-0 items-center justify-center"
      aria-label={`Daily completion ${clamped}%`}
    >
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className="text-muted"
        />
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className={cn(
            "transition-all duration-300",
            clamped === 100 ? "text-success" : "text-primary"
          )}
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}
