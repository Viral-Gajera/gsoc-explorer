"use client";

import * as React from "react";
import {
  Bookmark,
  BookOpen,
  Code2,
  ExternalLink,
  Globe,
  Lightbulb,
  Mail,
  MessageSquare,
  Rss,
  Search,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { IndexedProject, OrgMatchResult } from "@/lib/types";
import { HighlightText } from "./highlight-text";
import { OrgAvatar } from "./org-avatar";

interface OrgDetailSheetProps {
  result: OrgMatchResult | null;
  allYears: number[];
  highlightRegex: RegExp | null;
  hasTextQuery: boolean;
  isBookmarked: boolean;
  onToggleBookmark: (name: string) => void;
  onClose: () => void;
  onFilterTech: (tech: string) => void;
  onFilterTopic: (topic: string) => void;
}

export function OrgDetailSheet({
  result,
  allYears,
  highlightRegex,
  hasTextQuery,
  isBookmarked,
  onToggleBookmark,
  onClose,
  onFilterTech,
  onFilterTopic,
}: OrgDetailSheetProps) {
  return (
    <Sheet open={Boolean(result)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full data-[side=right]:w-full data-[side=right]:sm:max-w-2xl lg:data-[side=right]:max-w-2xl overflow-y-auto p-0 gap-0"
      >
        {result && (
          <OrgDetailBody
            key={`${result.org.raw.name}-${hasTextQuery ? "q" : "all"}`}
            result={result}
            allYears={allYears}
            highlightRegex={highlightRegex}
            hasTextQuery={hasTextQuery}
            isBookmarked={isBookmarked}
            onToggleBookmark={onToggleBookmark}
            onFilterTech={onFilterTech}
            onFilterTopic={onFilterTopic}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function OrgDetailBody({
  result,
  allYears,
  highlightRegex,
  hasTextQuery,
  isBookmarked,
  onToggleBookmark,
  onFilterTech,
  onFilterTopic,
}: Omit<OrgDetailSheetProps, "onClose" | "result"> & { result: OrgMatchResult }) {
  const [selectedYear, setSelectedYear] = React.useState<number | "all">("all");
  const [localSearch, setLocalSearch] = React.useState("");
  const [matchingOnly, setMatchingOnly] = React.useState(
    hasTextQuery && result.matchedProjects.length > 0
  );

  const org = result.org.raw;

  const matchedSet = React.useMemo(() => {
    return new Set<IndexedProject>(result?.matchedProjects ?? []);
  }, [result]);

  const maxProjectsInYear = React.useMemo(() => {
    if (!org) return 1;
    let m = 1;
    for (const yd of Object.values(org.years)) {
      if (yd.n > m) m = yd.n;
    }
    return m;
  }, [org]);

  const visibleProjects = React.useMemo(() => {
    if (!result) return [];
    const q = localSearch.trim().toLowerCase();
    return result.org.allProjects
      .filter((p) => {
        if (selectedYear !== "all" && p.year !== selectedYear) return false;
        if (matchingOnly && hasTextQuery && !matchedSet.has(p)) return false;
        if (q && !p.allL.includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.year - a.year || a.raw.t.localeCompare(b.raw.t));
  }, [result, selectedYear, matchingOnly, hasTextQuery, matchedSet, localSearch]);

  const links = React.useMemo(() => {
    if (!org) return [];
    const list: { label: string; href: string; icon: React.ReactNode }[] = [];
    if (org.url) list.push({ label: "Website", href: org.url, icon: <Globe className="size-3.5" /> });
    if (org.ideas) list.push({ label: "Ideas List", href: org.ideas, icon: <Lightbulb className="size-3.5" /> });
    if (org.guide) list.push({ label: "Guide", href: org.guide, icon: <BookOpen className="size-3.5" /> });
    if (org.blog) list.push({ label: "Blog", href: org.blog, icon: <Rss className="size-3.5" /> });
    if (org.ml) list.push({ label: "Mailing List", href: org.ml, icon: <MessageSquare className="size-3.5" /> });
    if (org.email) {
      const href = org.email.startsWith("mailto:") ? org.email : `mailto:${org.email}`;
      list.push({ label: "Email", href, icon: <Mail className="size-3.5" /> });
    }
    if (org.tw) list.push({ label: "Twitter / X", href: org.tw, icon: <ExternalLink className="size-3.5" /> });
    return list;
  }, [org]);

  return (
    <div className="flex flex-col">
            <SheetHeader className="border-b border-border bg-card p-5 pr-12">
              <div className="flex items-start gap-3.5">
                <OrgAvatar name={org.name} src={org.img} bg={org.bg} size="lg" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle className="text-lg font-semibold leading-tight">
                      <HighlightText text={org.name} regex={highlightRegex} />
                    </SheetTitle>
                    <Badge variant="secondary" className="text-[11px]">
                      {org.cat}
                    </Badge>
                  </div>
                  <SheetDescription className="text-xs leading-relaxed">
                    <HighlightText text={org.desc} regex={highlightRegex} />
                  </SheetDescription>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Button
                  variant={isBookmarked ? "default" : "outline"}
                  size="xs"
                  onClick={() => onToggleBookmark(org.name)}
                >
                  <Bookmark className={cn("size-3.5", isBookmarked && "fill-current")} />
                  {isBookmarked ? "Bookmarked" : "Bookmark"}
                </Button>
                {links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    {l.icon}
                    {l.label}
                  </a>
                ))}
              </div>
              {org.irc && (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground break-all">
                  IRC / Chat: {org.irc}
                </p>
              )}
            </SheetHeader>

            <div className="space-y-5 p-5">
              {/* Stats row */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">Years Active</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">
                    {org.stats.yc}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      / {allYears.length}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">Total Projects</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{org.stats.tp}</div>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">Avg Projects / Yr</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{org.stats.ap}</div>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {hasTextQuery ? "Query Hits" : "Recent Streak"}
                  </div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-primary">
                    {hasTextQuery ? result.hits : `${org.stats.sk} yr`}
                  </div>
                </div>
              </div>

              {/* Match breakdown when text query active */}
              {hasTextQuery && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    Hit breakdown:
                  </span>
                  <span className="tabular-nums">Name: {result.fieldHits.name}</span>
                  <span className="tabular-nums">Desc: {result.fieldHits.desc}</span>
                  <span className="tabular-nums">Tech: {result.fieldHits.tech}</span>
                  <span className="tabular-nums">Topics: {result.fieldHits.topics}</span>
                  <span className="tabular-nums">Projects: {result.fieldHits.projects}</span>
                </div>
              )}

              {/* Interactive year-by-year bar chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Projects by Year (click bar to filter)
                  </h3>
                  {selectedYear !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedYear("all")}
                      className="text-xs text-primary hover:underline"
                    >
                      Show all years
                    </button>
                  )}
                </div>
                <div className="flex h-32 items-end gap-1.5 overflow-x-auto rounded-lg border border-border bg-muted/25 p-3">
                  {allYears.map((yr) => {
                    const count = org.years[String(yr)]?.n ?? 0;
                    const heightPct = count > 0 ? Math.max(12, Math.round((count / maxProjectsInYear) * 100)) : 4;
                    const isSelected = selectedYear === yr;
                    const isMatchedYr = result.matchedYears.includes(yr) && hasTextQuery;
                    return (
                      <button
                        key={yr}
                        type="button"
                        disabled={count === 0}
                        onClick={() => setSelectedYear(isSelected ? "all" : yr)}
                        className="group flex h-full min-w-[26px] flex-1 shrink-0 flex-col items-center justify-end gap-1 disabled:opacity-40"
                        aria-label={`${yr}: ${count} projects`}
                      >
                        <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                          {count || ""}
                        </span>
                        <div
                          className={cn(
                            "w-full rounded-t transition-all",
                            count === 0
                              ? "bg-muted"
                              : isSelected
                                ? "bg-primary ring-2 ring-primary/40"
                                : isMatchedYr
                                  ? "bg-amber-500 dark:bg-amber-400 group-hover:bg-amber-400"
                                  : "bg-primary/65 group-hover:bg-primary"
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          {String(yr).slice(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Technologies & Topics */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Technologies ({org.tech.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {org.tech.length === 0 ? (
                      <span className="text-xs text-muted-foreground">None listed</span>
                    ) : (
                      org.tech.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onFilterTech(t)}
                          title={`Filter by technology: ${t}`}
                          className="rounded-md border border-border bg-secondary/70 px-2 py-0.5 text-xs transition-colors hover:border-primary/50 hover:bg-accent"
                        >
                          <HighlightText text={t} regex={highlightRegex} />
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Topics ({org.topics.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {org.topics.length === 0 ? (
                      <span className="text-xs text-muted-foreground">None listed</span>
                    ) : (
                      org.topics.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onFilterTopic(t)}
                          title={`Filter by topic: ${t}`}
                          className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                        >
                          <HighlightText text={t} regex={highlightRegex} />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <Separator />

              {/* Projects explorer inside drawer */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Projects ({visibleProjects.length}
                    {selectedYear !== "all" ? ` in ${selectedYear}` : ""})
                  </h3>
                  {hasTextQuery && (
                    <div className="flex items-center gap-2">
                      <Label htmlFor="drawer-match-only" className="cursor-pointer text-xs">
                        Matching only ({result.matchedProjects.length})
                      </Label>
                      <Switch
                        id="drawer-match-only"
                        checked={matchingOnly}
                        onCheckedChange={(c) => setMatchingOnly(Boolean(c))}
                      />
                    </div>
                  )}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    placeholder="Filter this organization's projects..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>

                {visibleProjects.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No projects match the current filters.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {visibleProjects.slice(0, 60).map((proj, idx) => {
                      const isMatch = hasTextQuery && matchedSet.has(proj);
                      return (
                        <article
                          key={`${proj.year}-${proj.raw.t}-${idx}`}
                          className={cn(
                            "rounded-lg border p-3 space-y-1.5",
                            isMatch
                              ? "border-amber-500/40 bg-amber-500/[0.04]"
                              : "border-border bg-card"
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h4 className="text-sm font-medium leading-snug">
                              <HighlightText text={proj.raw.t} regex={highlightRegex} />
                            </h4>
                            <Badge variant="outline" className="shrink-0 font-mono text-[10px] tabular-nums">
                              {proj.year}
                            </Badge>
                          </div>
                          {(proj.raw.d || proj.raw.sd) && (
                            <p className="text-xs leading-relaxed text-muted-foreground line-clamp-4">
                              <HighlightText
                                text={proj.raw.d || proj.raw.sd || ""}
                                regex={highlightRegex}
                              />
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <User className="size-3" />
                              <HighlightText text={proj.raw.s || "Unknown"} regex={highlightRegex} />
                            </span>
                            <div className="flex items-center gap-2">
                              {proj.raw.cu && (
                                <a
                                  href={proj.raw.cu}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-primary hover:underline"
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
                                  className="inline-flex items-center gap-1 text-primary hover:underline"
                                >
                                  <ExternalLink className="size-3" />
                                  Archive
                                </a>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                    {visibleProjects.length > 60 && (
                      <p className="text-center text-xs text-muted-foreground">
                        Showing first 60 of {visibleProjects.length} projects. Narrow by year or search above.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
    </div>
  );
}
