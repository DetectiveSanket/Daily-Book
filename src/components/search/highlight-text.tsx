"use client";

import { getHighlightSegments } from "@/lib/utils/search-highlight";

export function HighlightText({
  text,
  query,
  className,
}: {
  text: string;
  query: string;
  className?: string;
}) {
  const segments = getHighlightSegments(text, query);

  if (segments.length === 0) {
    return null;
  }

  return (
    <span className={className}>
      {segments.map((seg, index) =>
        seg.highlighted ? (
          <mark
            key={`${index}-${seg.text}`}
            className="rounded-xs bg-primary/20 px-0.5 font-semibold text-foreground dark:bg-primary/35"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={`${index}-${seg.text}`}>{seg.text}</span>
        )
      )}
    </span>
  );
}
