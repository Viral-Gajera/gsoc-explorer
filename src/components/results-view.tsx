"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  Code2,
  ExternalLink,
  Lightbulb,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  IndexedProject,
  OrgMatchResult,
  SortDir,
  SortField,
  ViewMode,
} from "@/lib/types";
import { HighlightText } from "./highlight-text";
import { OrgAvatar } from "./org-avatar";
import { YearStrip } from "./year-strip";

interface ResultsViewProps {
  results: OrgMatchResult[];
  viewMode: ViewMode;
  allYears: number[];
  sortField: SortField;
  sortDir: SortDir;
  onSort: (field: SortField) => void;
  hasTextQuery: boolean;
  highlightRegex: RegExp | null;
  bookmarks: Set<string>;
  onToggleBookmark: (name: string) => void;
  onSelectOrg: (r: OrgMatchResult) => void;
}

const PAGE_SIZE_CARDS = 36;
const PAGE_SIZE_PROJECTS = 50;

export function ResultsView({
  results,
  viewMode,
  allYears,
  sortField,
  sortDir,
  onSort,
  hasTextQuery,
  highlightRegex,
  bookmarks,
  onToggleBookmark,
  onSelectOrg,
}: ResultsViewProps) {
  const [visibleCards, setVisibleCards] = React.useState(PAGE_SIZE_CARDS);
  const [visibleProjects, setVisibleProjects] = React.useState(PAGE_SIZE_PROJECTS);

  const flatProjects = React.useMemo(() => {
    if (viewMode !== "projects") return [];
    const list: { proj: IndexedProject; orgResult: OrgMatchResult }[] = [];
    for (const r of results) {
      const source = hasTextQuery ? r.matchedProjects : r.org.allProjects;
      for (const proj of source) {
        list.push({ proj, orgResult: r });
      }
    }
    list.sort((a, b) => b.proj.year - a.proj.year || a.proj.orgName.localeCompare(b.proj.orgName));
    return list;
  }, [results, viewMode, hasTextQuery]);

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
        <p className="text-base font-semibold">No organizations match your query</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          Try relaxing a year filter, replacing <code className="font-mono">AND</code> with{" "}
          <code className="font-mono">OR</code>, or checking the syntax cheatsheet.
        </p>
      </div>
    );
  }

  // ---- CARDS VIEW ----
  if (viewMode === "cards") {
    const shown = results.slice(0, visibleCards);
    return (
      <div className="space-y-4">
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r, idx) => {
            const org = r.org.raw;
            const bookmarked = bookmarks.has(org.name);
            const matchedYearSet = hasTextQuery ? new Set(r.matchedYears) : undefined;
            return (
              <Card
                key={org.name}
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button, a")) return;
                  if (window.getSelection()?.toString()) return;
                  onSelectOrg(r);
                }}
                className={cn(
                  "group relative flex h-full cursor-pointer flex-col gap-3 p-4 transition-all hover:border-primary/45 hover:shadow-md",
                  idx >= 9 && "result-card-deferred"
                )}
              >
                <div className="flex items-start gap-3">
                  <OrgAvatar name={org.name} src={org.img} bg={org.bg} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectOrg(r)}
                        className="text-left text-sm font-semibold leading-snug text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline"
                      >
                        <HighlightText text={org.name} regex={highlightRegex} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(org.name)}
                        aria-label={bookmarked ? `Remove bookmark for ${org.name}` : `Bookmark ${org.name}`}
                        aria-pressed={bookmarked}
                        className={cn(
                          "shrink-0 rounded-md p-1 transition-colors",
                          bookmarked
                            ? "text-amber-500 hover:bg-amber-500/10"
                            : "text-muted-foreground/50 hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Bookmark className={cn("size-4", bookmarked && "fill-current")} />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        {org.cat}
                      </Badge>
                      {hasTextQuery && (
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 bg-amber-500/10 px-1.5 py-0 font-mono text-[10px] text-amber-800 dark:text-amber-300 tabular-nums"
                        >
                          {r.hits} hit{r.hits === 1 ? "" : "s"}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  <HighlightText text={org.desc || "No description provided."} regex={highlightRegex} />
                </p>

                {/* Year heatmap strip */}
                <div className="flex items-center justify-between gap-2">
                  <YearStrip
                    org={org}
                    allYears={allYears}
                    matchedYears={matchedYearSet}
                    compact
                  />
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {org.stats.yc} yr · {org.stats.tp} proj
                  </span>
                </div>

                {/* Tech tags */}
                {org.tech.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {org.tech.slice(0, 6).map((t) => (
                      <span
                        key={t}
                        className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 text-[10px] text-foreground/85"
                      >
                        <HighlightText text={t} regex={highlightRegex} />
                      </span>
                    ))}
                    {org.tech.length > 6 && (
                      <span className="px-1 py-0.5 text-[10px] text-muted-foreground">
                        +{org.tech.length - 6}
                      </span>
                    )}
                  </div>
                )}

                {/* Card footer */}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onSelectOrg(r)}
                    className="font-medium text-primary hover:underline tabular-nums"
                  >
                    {hasTextQuery && r.matchedProjects.length > 0
                      ? `${r.matchedProjects.length} matched project${r.matchedProjects.length === 1 ? "" : "s"} →`
                      : `Avg ${org.stats.ap}/yr · View details →`}
                  </button>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    {org.ideas && (
                      <a
                        href={org.ideas}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${org.name} ideas list`}
                        className="hover:text-foreground"
                        title="Ideas list"
                      >
                        <Lightbulb className="size-3.5" />
                      </a>
                    )}
                    {org.url && (
                      <a
                        href={org.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${org.name} website`}
                        className="hover:text-foreground"
                        title="Website"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {results.length > visibleCards && (
          <div className="flex justify-center pt-2">
            <Button
              variant="outline"
              onClick={() => setVisibleCards((c) => c + PAGE_SIZE_CARDS)}
            >
              Show more ({results.length - visibleCards} remaining)
            </Button>
          </div>
        )}
      </div>
    );
  }

  // ---- SORTABLE TABLE VIEW ----
  if (viewMode === "table") {
    const sortIcon = (field: SortField) => {
      if (sortField !== field) return <ArrowUpDown className="size-3 opacity-45" aria-hidden="true" />;
      return sortDir === "asc" ? (
        <ArrowUp className="size-3 text-primary" aria-hidden="true" />
      ) : (
        <ArrowDown className="size-3 text-primary" aria-hidden="true" />
      );
    };

    const renderSortTh = (field: SortField, label: string, alignRight = false) => {
      const isSorted = sortField === field;
      return (
        <th
          scope="col"
          aria-sort={isSorted ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
          className={cn(
            "sticky top-0 z-10 border-b border-border bg-muted/95 backdrop-blur p-0 text-xs font-semibold text-foreground whitespace-nowrap",
            alignRight && "text-right"
          )}
        >
          {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
          <button
            type="button"
            onClick={() => onSort(field)}
            aria-description="Sortable"
            className={cn(
              "inline-flex w-full min-h-9 items-center gap-1 px-3 py-2 hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
              alignRight && "justify-end"
            )}
          >
            <span>{label}</span>
            {sortIcon(field)}
          </button>
        </th>
      );
    };

    return (
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="gsoc-table-caption"
        className="table-scroll-region max-h-[72vh] rounded-xl border border-border bg-card shadow-xs"
      >
        <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left text-xs">
          <caption id="gsoc-table-caption" className="visually-hidden">
            Filtered Google Summer of Code organizations ({results.length} rows)
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky top-0 left-0 z-20 w-9 border-b border-border bg-muted/95 p-2 text-center"
              >
                <span className="visually-hidden">Bookmark</span>
              </th>
              {renderSortTh("name", "Organization")}
              <th
                scope="col"
                className="sticky top-0 z-10 border-b border-border bg-muted/95 px-3 py-2 text-xs font-semibold whitespace-nowrap"
              >
                Category
              </th>
              <th
                scope="col"
                className="sticky top-0 z-10 border-b border-border bg-muted/95 px-3 py-2 text-xs font-semibold whitespace-nowrap"
              >
                Activity (16–25)
              </th>
              {renderSortTh("hits", hasTextQuery ? "Hits" : "Scoped Proj", true)}
              {renderSortTh("yearsCount", "Years", true)}
              {renderSortTh("totalProjects", "Total Proj", true)}
              {renderSortTh("avgProjects", "Avg/Yr", true)}
              {renderSortTh("lastYear", "Last Yr", true)}
              <th
                scope="col"
                className="sticky top-0 z-10 border-b border-border bg-muted/95 px-3 py-2 text-xs font-semibold whitespace-nowrap"
              >
                Top Technologies
              </th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const org = r.org.raw;
              const bookmarked = bookmarks.has(org.name);
              return (
                <tr key={org.name} className="group hover:bg-muted/45">
                  <td className="sticky left-0 z-[1] border-b border-border/60 bg-card px-2 py-2 text-center group-hover:bg-muted/45">
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(org.name)}
                      aria-label={bookmarked ? `Remove bookmark for ${org.name}` : `Bookmark ${org.name}`}
                      aria-pressed={bookmarked}
                      className={cn(
                        "rounded p-1",
                        bookmarked ? "text-amber-500" : "text-muted-foreground/40 hover:text-foreground"
                      )}
                    >
                      <Bookmark className={cn("size-3.5", bookmarked && "fill-current")} />
                    </button>
                  </td>
                  <th scope="row" className="border-b border-border/60 px-3 py-2 font-medium">
                    <button
                      type="button"
                      onClick={() => onSelectOrg(r)}
                      className="flex items-center gap-2.5 text-left hover:text-primary"
                    >
                      <OrgAvatar name={org.name} src={org.img} bg={org.bg} size="sm" />
                      <span className="max-w-52 truncate">
                        <HighlightText text={org.name} regex={highlightRegex} />
                      </span>
                    </button>
                  </th>
                  <td className="border-b border-border/60 px-3 py-2 whitespace-nowrap text-muted-foreground">
                    {org.cat}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2">
                    <YearStrip
                      org={org}
                      allYears={allYears}
                      matchedYears={hasTextQuery ? new Set(r.matchedYears) : undefined}
                      compact
                    />
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 text-right font-mono font-semibold tabular-nums text-primary">
                    {r.hits}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 text-right font-mono tabular-nums">
                    {org.stats.yc}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 text-right font-mono tabular-nums">
                    {org.stats.tp}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 text-right font-mono tabular-nums">
                    {org.stats.ap}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 text-right font-mono tabular-nums">
                    {org.stats.ly}
                  </td>
                  <td className="border-b border-border/60 px-3 py-2 max-w-60">
                    <div className="truncate text-muted-foreground">
                      <HighlightText text={org.tech.slice(0, 5).join(", ")} regex={highlightRegex} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // ---- FLAT MATCHED PROJECTS VIEW ----
  const shownProj = flatProjects.slice(0, visibleProjects);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground tabular-nums">
        Showing {shownProj.length} of {flatProjects.length.toLocaleString()}{" "}
        {hasTextQuery ? "query-matched" : ""} projects across {results.length} organizations
      </p>

      {flatProjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
          Your query matched organization metadata (name, description, tech, or topics), not individual project text.
        </div>
      ) : (
        <div className="space-y-2.5">
          {shownProj.map(({ proj, orgResult }, i) => (
            <article
              key={`${proj.orgName}-${proj.year}-${proj.raw.t}-${i}`}
              className={cn(
                "rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/40",
                i >= 15 && "result-card-deferred"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectOrg(orgResult)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                    >
                      {proj.orgName}
                    </button>
                    <Badge variant="outline" className="font-mono text-[10px] tabular-nums">
                      {proj.year}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{proj.orgCat}</span>
                  </div>
                  <h3 className="text-sm font-semibold leading-snug">
                    <HighlightText text={proj.raw.t} regex={highlightRegex} />
                  </h3>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {proj.raw.cu && (
                    <a
                      href={proj.raw.cu}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-accent"
                    >
                      <Code2 className="size-3" />
                      Code
                    </a>
                  )}
                  {proj.raw.pu && (
                    <a
                      href={proj.raw.pu}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-accent"
                    >
                      <ExternalLink className="size-3" />
                      Project
                    </a>
                  )}
                </div>
              </div>

              {(proj.raw.d || proj.raw.sd) && (
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  <HighlightText text={proj.raw.d || proj.raw.sd || ""} regex={highlightRegex} />
                </p>
              )}

              <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                <User className="size-3" />
                <HighlightText text={proj.raw.s || "Unknown"} regex={highlightRegex} />
              </div>
            </article>
          ))}
        </div>
      )}

      {flatProjects.length > visibleProjects && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            onClick={() => setVisibleProjects((c) => c + PAGE_SIZE_PROJECTS)}
          >
            Show more projects ({(flatProjects.length - visibleProjects).toLocaleString()} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
