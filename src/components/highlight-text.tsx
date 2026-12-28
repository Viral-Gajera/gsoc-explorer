"use client";

import * as React from "react";
import { splitHighlight } from "@/lib/query-engine";

interface HighlightTextProps {
  text: string;
  regex: RegExp | null;
  className?: string;
}

export function HighlightText({ text, regex, className }: HighlightTextProps) {
  const segments = React.useMemo(() => splitHighlight(text, regex), [text, regex]);

  if (!regex || segments.length === 1) {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark key={i} className="search-hl">
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
}
