"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { NormalizedOrg } from "@/lib/types";

interface YearStripProps {
  org: NormalizedOrg;
  allYears: number[];
  matchedYears?: Set<number>;
  compact?: boolean;
}

export function YearStrip({ org, allYears, matchedYears, compact = false }: YearStripProps) {
  return (
    <div
      className={cn("flex items-center", compact ? "gap-0.5" : "gap-1")}
      aria-label={`Participated in ${org.stats.yc} years: ${org.stats.yl.join(", ")}`}
    >
      {allYears.map((yr) => {
        const yd = org.years[String(yr)];
        const count = yd?.n ?? 0;
        const active = count > 0;
        const isMatched = matchedYears?.has(yr);

        const intensityClass = !active
          ? "bg-muted border border-border/50"
          : isMatched
            ? "bg-amber-500 dark:bg-amber-400 border border-amber-600/40"
            : count >= 15
              ? "bg-primary"
              : count >= 6
                ? "bg-primary/70"
                : "bg-primary/40";

        return (
          <Tooltip key={yr}>
            <TooltipTrigger
              render={
                <span
                  className={cn(
                    "inline-block rounded-[3px] transition-transform hover:scale-125",
                    compact ? "h-3 w-2" : "h-3.5 w-2.5",
                    intensityClass
                  )}
                />
              }
            />
            <TooltipContent side="top" className="text-xs tabular-nums">
              <span className="font-semibold">{yr}</span>:{" "}
              {active ? `${count} project${count === 1 ? "" : "s"}` : "Did not participate"}
              {isMatched ? " (matches)" : ""}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
