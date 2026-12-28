"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FolderGit2,
  HelpCircle,
  LayoutGrid,
  ListFilter,
  SlidersHorizontal,
  Table2,
  Terminal,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  exportCompactJson,
  exportOrgsCsv,
  exportProjectsCsv,
  loadDataset,
} from "@/lib/data";
import {
  buildHighlightRegex,
  createDefaultFacets,
  evaluateQuery,
  parseQuery,
} from "@/lib/query-engine";
import type {
  DatasetMeta,
  FacetFilters,
  FilterRuleGroup,
  IndexedOrg,
  OrgMatchResult,
  SavedQuery,
  SortDir,
  SortField,
  ViewMode,
} from "@/lib/types";
import { FacetSidebar } from "./facet-sidebar";
import { OrgDetailSheet } from "./org-detail-sheet";
import { QueryBar } from "./query-bar";
import { ResultsView } from "./results-view";
import { createInitialRuleGroup, RuleBuilder } from "./rule-builder";
import { ThemeToggle } from "./theme-toggle";

const BOOKMARKS_KEY = "gsoc-explorer-bookmarks-v1";
const SAVED_QUERIES_KEY = "gsoc-explorer-saved-queries-v1";
const STORAGE_SYNC_EVENT = "gsoc-storage-sync";

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(STORAGE_SYNC_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STORAGE_SYNC_EVENT, cb);
  };
}

function readBookmarksRaw(): string {
  try {
    return localStorage.getItem(BOOKMARKS_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function readSavedQueriesRaw(): string {
  try {
    return localStorage.getItem(SAVED_QUERIES_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseInitialFacets(searchParams: URLSearchParams): FacetFilters {
  const base = createDefaultFacets();
  const yearsParam = searchParams.get("years");
  const yearMode = searchParams.get("ym");
  const catsParam = searchParams.get("cat");
  const techParam = searchParams.get("tech");
  const topicParam = searchParams.get("topic");
  return {
    ...base,
    years: yearsParam
      ? yearsParam
          .split(",")
          .map(Number)
          .filter((y) => Number.isFinite(y))
      : base.years,
    yearMode: yearMode === "all" || yearMode === "none" ? yearMode : "any",
    categories: catsParam ? catsParam.split("|").filter(Boolean) : base.categories,
    tech: techParam ? techParam.split("|").filter(Boolean) : base.tech,
    topics: topicParam ? topicParam.split("|").filter(Boolean) : base.topics,
  };
}

function parseInitialView(searchParams: URLSearchParams): ViewMode {
  const v = searchParams.get("view");
  return v === "table" || v === "projects" ? v : "cards";
}

function parseInitialSort(searchParams: URLSearchParams): SortField {
  const s = searchParams.get("sort");
  if (
    s === "hits" ||
    s === "name" ||
    s === "yearsCount" ||
    s === "totalProjects" ||
    s === "avgProjects" ||
    s === "lastYear" ||
    s === "streak" ||
    s === "matchedProjects"
  ) {
    return s;
  }
  return "hits";
}

function countActiveFacets(f: FacetFilters, totalYears: number): number {
  let n = 0;
  if (f.years.length > 0) n++;
  if (f.categories.length > 0) n++;
  if (f.tech.length > 0) n++;
  if (f.topics.length > 0) n++;
  if (f.yearsCountRange[0] > 1 || f.yearsCountRange[1] < totalYears) n++;
  if (f.avgProjectsRange[0] > 0 || f.avgProjectsRange[1] < 80) n++;
  if (f.minTotalProjects > 0) n++;
  if (f.minStreak > 0) n++;
  if (f.hasIdeas) n++;
  if (f.hasGuide) n++;
  if (f.hasBlog) n++;
  if (f.hasEmail) n++;
  if (f.hasIrc) n++;
  if (f.bookmarkedOnly) n++;
  if (f.requireProjectMatch) n++;
  return n;
}

function MetricLabel({
  label,
  description,
  formula,
}: {
  label: string;
  description: string;
  formula: string;
}) {
  return (
    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
      <span>{label}</span>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-label={`About ${label}`}
              className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          }
        >
          <HelpCircle className="size-3" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent
          side="top"
          sideOffset={6}
          className="flex max-w-[260px] flex-col items-start gap-1.5 rounded-lg px-3 py-2.5 text-left leading-relaxed shadow-lg"
        >
          <span className="font-semibold">{label}</span>
          <span className="text-[11px] opacity-90">{description}</span>
          <code className="mt-0.5 block w-full whitespace-pre-line rounded bg-background/15 px-2 py-1 font-mono text-[10px] leading-snug">
            {formula}
          </code>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

export function GsocExplorer() {
  const searchParams = useSearchParams();
  const queryInputRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [orgs, setOrgs] = React.useState<IndexedOrg[]>([]);
  const [meta, setMeta] = React.useState<DatasetMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState(() => searchParams.get("q") ?? "");
  const [debouncedQuery, setDebouncedQuery] = React.useState(() => searchParams.get("q") ?? "");
  const [activeTab, setActiveTab] = React.useState<"query" | "builder">("query");
  const [ruleGroup, setRuleGroup] = React.useState<FilterRuleGroup>(() => createInitialRuleGroup());
  const [facets, setFacets] = React.useState<FacetFilters>(() => parseInitialFacets(searchParams));
  const [viewMode, setViewMode] = React.useState<ViewMode>(() => parseInitialView(searchParams));
  const [sortField, setSortField] = React.useState<SortField>(() => parseInitialSort(searchParams));
  const [sortDir, setSortDir] = React.useState<SortDir>(() =>
    searchParams.get("dir") === "asc" ? "asc" : "desc"
  );
  const [selectedOrgName, setSelectedOrgName] = React.useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);
  const [shareCopied, setShareCopied] = React.useState(false);

  const bookmarksRaw = React.useSyncExternalStore(subscribeStorage, readBookmarksRaw, () => "[]");
  const savedQueriesRaw = React.useSyncExternalStore(subscribeStorage, readSavedQueriesRaw, () => "[]");

  const bookmarks = React.useMemo(() => {
    try {
      return new Set(JSON.parse(bookmarksRaw) as string[]);
    } catch {
      return new Set<string>();
    }
  }, [bookmarksRaw]);

  const savedQueries = React.useMemo(() => {
    try {
      return JSON.parse(savedQueriesRaw) as SavedQuery[];
    } catch {
      return [] as SavedQuery[];
    }
  }, [savedQueriesRaw]);

  // Load dataset
  React.useEffect(() => {
    let active = true;
    loadDataset()
      .then((data) => {
        if (!active) return;
        setOrgs(data.orgs);
        setMeta(data.meta);
        setFacets((prev) => ({
          ...prev,
          yearsCountRange: [1, data.meta.years.length],
        }));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load dataset");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounce query for snappy typing
  React.useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query), 110);
    return () => window.clearTimeout(id);
  }, [query]);

  // Sync key state to URL without cluttering history
  React.useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (facets.years.length > 0) params.set("years", facets.years.join(","));
    if (facets.yearMode !== "any") params.set("ym", facets.yearMode);
    if (facets.categories.length > 0) params.set("cat", facets.categories.join("|"));
    if (facets.tech.length > 0) params.set("tech", facets.tech.join("|"));
    if (facets.topics.length > 0) params.set("topic", facets.topics.join("|"));
    if (viewMode !== "cards") params.set("view", viewMode);
    if (sortField !== "hits") params.set("sort", sortField);
    if (sortDir !== "desc") params.set("dir", sortDir);

    const qs = params.toString();
    const nextSearch = qs ? `?${qs}` : "";
    if (window.location.search !== nextSearch) {
      const target = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      window.history.replaceState(null, "", target);
    }
  }, [debouncedQuery, facets, viewMode, sortField, sortDir]);

  // Keyboard shortcuts (Cmd/Ctrl+K or / to focus query bar)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveTab("query");
        window.setTimeout(() => queryInputRef.current?.focus(), 0);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (inEditable) return;

      if (e.key === "/") {
        e.preventDefault();
        setActiveTab("query");
        window.setTimeout(() => queryInputRef.current?.focus(), 0);
      } else if (e.key === "1") {
        setViewMode("cards");
      } else if (e.key === "2") {
        setViewMode("table");
      } else if (e.key === "3") {
        setViewMode("projects");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Parse query live for instant feedback, evaluate with debounced query
  const liveParsed = React.useMemo(() => parseQuery(query), [query]);
  const evalParsed = React.useMemo(() => parseQuery(debouncedQuery), [debouncedQuery]);
  const hasTextQuery =
    evalParsed.positiveTerms.length > 0 || evalParsed.positiveRegexes.length > 0;
  const highlightRegex = React.useMemo(
    () => buildHighlightRegex(evalParsed.positiveTerms, evalParsed.positiveRegexes),
    [evalParsed.positiveTerms, evalParsed.positiveRegexes]
  );

  // Run query engine!
  const results = React.useMemo(() => {
    if (orgs.length === 0) return [] as OrgMatchResult[];
    return evaluateQuery(orgs, evalParsed, facets, bookmarks);
  }, [orgs, evalParsed, facets, bookmarks]);

  // Sort results
  const sortedResults = React.useMemo(() => {
    const arr = [...results];
    const factor = sortDir === "asc" ? 1 : -1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    arr.sort((a, b) => {
      switch (sortField) {
        case "name":
          return factor * collator.compare(a.org.raw.name, b.org.raw.name);
        case "hits":
          return factor * (a.hits - b.hits) || collator.compare(a.org.raw.name, b.org.raw.name);
        case "yearsCount":
          return factor * (a.org.raw.stats.yc - b.org.raw.stats.yc) || b.hits - a.hits;
        case "totalProjects":
          return factor * (a.org.raw.stats.tp - b.org.raw.stats.tp);
        case "avgProjects":
          return factor * (a.org.raw.stats.ap - b.org.raw.stats.ap);
        case "lastYear":
          return factor * (a.org.raw.stats.ly - b.org.raw.stats.ly) || b.org.raw.stats.yc - a.org.raw.stats.yc;
        case "streak":
          return factor * (a.org.raw.stats.sk - b.org.raw.stats.sk);
        case "matchedProjects":
          return factor * (a.matchedProjects.length - b.matchedProjects.length);
        default:
          return 0;
      }
    });
    return arr;
  }, [results, sortField, sortDir]);

  // Aggregate KPIs & year distribution
  const stats = React.useMemo(() => {
    let totalHits = 0;
    let totalMatchedProjects = 0;
    let totalScopedProjects = 0;
    const yearCounts = new Map<number, number>();
    const categoryCounts = new Map<string, number>();

    for (const r of results) {
      totalHits += r.hits;
      totalMatchedProjects += r.matchedProjects.length;
      totalScopedProjects += r.scopedProjectCount;
      categoryCounts.set(r.org.raw.cat, (categoryCounts.get(r.org.raw.cat) ?? 0) + 1);
      for (const y of r.org.raw.stats.yl) {
        yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
      }
    }

    const avgYrs =
      results.length > 0
        ? Math.round(
            (results.reduce((sum, r) => sum + r.org.raw.stats.yc, 0) / results.length) * 10
          ) / 10
        : 0;

    return {
      totalHits,
      totalMatchedProjects,
      totalScopedProjects,
      avgYrs,
      yearCounts,
      categoryCounts,
    };
  }, [results]);

  const maxYearOrgs = React.useMemo(() => {
    let m = 1;
    for (const v of stats.yearCounts.values()) if (v > m) m = v;
    return m;
  }, [stats.yearCounts]);

  const selectedOrgResult = React.useMemo(() => {
    if (!selectedOrgName) return null;
    return results.find((r) => r.org.raw.name === selectedOrgName) ?? null;
  }, [results, selectedOrgName]);

  const activeFacetCount = countActiveFacets(
    facets,
    meta?.years.length ?? facets.yearsCountRange[1]
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "name" ? "asc" : "desc");
    }
  };

  const toggleBookmark = (name: string) => {
    const next = new Set(bookmarks);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...next]));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  };

  const handleSaveQuery = (name: string) => {
    const entry: SavedQuery = {
      id: `sq-${Date.now()}`,
      name,
      query: query.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...savedQueries].slice(0, 25);
    try {
      localStorage.setItem(SAVED_QUERIES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedQueries.filter((q) => q.id !== id);
    try {
      localStorage.setItem(SAVED_QUERIES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const resetAll = () => {
    setQuery("");
    setDebouncedQuery("");
    setFacets(createDefaultFacets(meta?.years.length));
    setSortField("hits");
    setSortDir("desc");
  };

  const toggleChartYear = (yr: number) => {
    setFacets((prev) => {
      const exists = prev.years.includes(yr);
      const years = exists
        ? prev.years.filter((y) => y !== yr)
        : [...prev.years, yr].sort((a, b) => a - b);
      return { ...prev, years };
    });
  };

  const sidebarContent = meta ? (
    <FacetSidebar
      meta={meta}
      facets={facets}
      onChange={setFacets}
      onReset={() => setFacets(createDefaultFacets(meta.years.length))}
      activeCount={activeFacetCount}
      bookmarkCount={bookmarks.size}
      availableCategoryCounts={stats.categoryCounts}
    />
  ) : null;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top sticky header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Terminal className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                GSoC Explorer
              </h1>
              <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                {meta
                  ? `${meta.totalOrgs} organizations · ${meta.totalProjects.toLocaleString()} projects · ${meta.years[0]}–${meta.years[meta.years.length - 1]}`
                  : "Loading GSoC archive..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Filters Trigger */}
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger
                render={
                  <Button variant="outline" size="sm" className="lg:hidden">
                    <SlidersHorizontal className="size-3.5" />
                    <span>Filters</span>
                    {activeFacetCount > 0 && (
                      <Badge variant="secondary" className="ml-0.5 px-1 py-0 text-[10px]">
                        {activeFacetCount}
                      </Badge>
                    )}
                  </Button>
                }
              />
              <SheetContent side="left" className="w-80 overflow-y-auto p-4">
                <SheetHeader className="p-0 pb-3">
                  <SheetTitle className="sr-only">Filters</SheetTitle>
                </SheetHeader>
                {sidebarContent}
              </SheetContent>
            </Sheet>

            {/* Export Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="outline" size="sm" disabled={sortedResults.length === 0}>
                    <Download className="size-3.5" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => exportCompactJson(sortedResults, query)}>
                  <FileJson className="size-4" />
                  <span>Organizations JSON</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportOrgsCsv(sortedResults)}>
                  <FileSpreadsheet className="size-4" />
                  <span>Organizations CSV</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportProjectsCsv(sortedResults)}>
                  <FolderGit2 className="size-4" />
                  <span>Projects CSV</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="outline"
              size="icon"
              className="size-8"
              nativeButton={false}
              render={
                <a
                  href="https://github.com/Viral-Gajera/gsoc-explorer"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View repository on GitHub"
                  title="View on GitHub"
                />
              }
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="size-4"
                aria-hidden="true"
              >
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
            </Button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-6 px-4 py-5">
        {/* Desktop Facet Sidebar */}
        <aside
          aria-label="Organization filters"
          className="hidden w-72 shrink-0 lg:block"
        >
          <div className="sticky top-[4.5rem] max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-xs">
            {sidebarContent ?? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main id="main-content" className="min-w-0 flex-1 space-y-4">
          {/* Query Modes: Search Query vs Visual Nested Builder */}
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v === "builder" ? "builder" : "query")}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList>
                <TabsTrigger value="query" className="gap-1.5 text-xs">
                  <Terminal className="size-3.5" />
                  Search Query
                </TabsTrigger>
                <TabsTrigger value="builder" className="gap-1.5 text-xs">
                  <Wand2 className="size-3.5" />
                  Visual Rule Builder
                </TabsTrigger>
              </TabsList>

              {(query.trim() || activeFacetCount > 0) && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                >
                  Clear all filters & query
                </button>
              )}
            </div>

            <TabsContent value="query" className="mt-0">
              <QueryBar
                query={query}
                onChange={setQuery}
                parsed={liveParsed}
                inputRef={queryInputRef}
                savedQueries={savedQueries}
                onSaveQuery={handleSaveQuery}
                onLoadSaved={(sq) => {
                  setQuery(sq.query);
                  setActiveTab("query");
                }}
                onDeleteSaved={handleDeleteSaved}
                onCopyShareLink={handleCopyShareLink}
                shareCopied={shareCopied}
                onSelectPreset={(q) => setQuery(q)}
              />
            </TabsContent>

            <TabsContent value="builder" className="mt-0">
              <RuleBuilder
                rootGroup={ruleGroup}
                onChange={setRuleGroup}
                onApplyToQuery={(nextQuery) => {
                  setQuery(nextQuery);
                  setActiveTab("query");
                }}
              />
            </TabsContent>
          </Tabs>

          {/* Error state */}
          {loadError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              Failed to load dataset: {loadError}
            </div>
          )}

          {/* KPI Strip + Clickable Year Distribution */}
          {meta && !loading && (
            <section
              aria-label="Summary metrics"
              className="grid gap-3 rounded-xl border border-border bg-card p-3.5 shadow-xs sm:grid-cols-12"
            >
              <div className="grid grid-cols-2 items-center pl-5 gap-3 sm:col-span-7 sm:grid-cols-4">
                <div>
                  <MetricLabel
                    label="Matching Orgs"
                    description="Organizations that pass your current search query and sidebar filters out of the full dataset."
                    formula={`${results.length} matching / ${meta.totalOrgs} total orgs`}
                  />
                  <div className="mt-0.5 text-xl font-bold tracking-tight tabular-nums">
                    {results.length}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      / {meta.totalOrgs}
                    </span>
                  </div>
                </div>
                <div>
                  <MetricLabel
                    label={hasTextQuery ? "Matched Projects" : "Scoped Projects"}
                    description={
                      hasTextQuery
                        ? "Projects within matching orgs that directly match your text search."
                        : "Total GSoC projects across matching orgs (limited to selected years, if any)."
                    }
                    formula={
                      hasTextQuery
                        ? `sum(matched projects per org) = ${stats.totalMatchedProjects.toLocaleString()}`
                        : `sum(projects in scope per org) = ${stats.totalScopedProjects.toLocaleString()}`
                    }
                  />
                  <div className="mt-0.5 text-xl font-bold tracking-tight tabular-nums">
                    {(hasTextQuery ? stats.totalMatchedProjects : stats.totalScopedProjects).toLocaleString()}
                  </div>
                </div>
                <div>
                  <MetricLabel
                    label={hasTextQuery ? "Total Hits" : "Avg Editions"}
                    description={
                      hasTextQuery
                        ? "Total number of times your search terms matched across matching org names, tags, descriptions, and projects."
                        : "Average number of GSoC years (editions) each matching organization has participated in."
                    }
                    formula={
                      hasTextQuery
                        ? `sum(keyword hits per org) = ${stats.totalHits.toLocaleString()}`
                        : results.length > 0
                          ? `sum(years per org) / orgs\n${results.reduce((s, r) => s + r.org.raw.stats.yc, 0).toLocaleString()} / ${results.length} = ${stats.avgYrs} yr`
                          : "sum(years per org) / orgs = 0 yr"
                    }
                  />
                  <div className="mt-0.5 text-xl font-bold tracking-tight tabular-nums text-primary">
                    {hasTextQuery ? stats.totalHits.toLocaleString() : `${stats.avgYrs} yr`}
                  </div>
                </div>
                <div>
                  <MetricLabel
                    label="Avg Projects / Yr"
                    description="Average of each matching org's yearly project count — a rough proxy for org size and acceptance volume."
                    formula={
                      results.length > 0
                        ? `sum(org avg projects/yr) / orgs\n${results.reduce((s, r) => s + r.org.raw.stats.ap, 0).toFixed(1)} / ${results.length} = ${(
                            results.reduce((s, r) => s + r.org.raw.stats.ap, 0) / results.length
                          ).toFixed(1)}`
                        : "sum(org avg projects/yr) / orgs = 0"
                    }
                  />
                  <div className="mt-0.5 text-xl font-bold tracking-tight tabular-nums">
                    {results.length > 0
                      ? (
                          results.reduce((s, r) => s + r.org.raw.stats.ap, 0) / results.length
                        ).toFixed(1)
                      : "0"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-1 border-t border-border/70 pt-2.5 sm:col-span-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-muted-foreground">
                    Orgs by Year (click to toggle)
                  </span>
                  {facets.years.length > 0 && (
                    <span className="font-mono text-primary">
                      {facets.years.length} selected ({facets.yearMode})
                    </span>
                  )}
                </div>
                <div className="flex h-12 items-end gap-1 overflow-x-auto pb-0.5">
                  {[...meta.years].reverse().map((yr) => {
                    const count = stats.yearCounts.get(yr) ?? 0;
                    const hPct = count > 0 ? Math.max(14, Math.round((count / maxYearOrgs) * 100)) : 4;
                    const selected = facets.years.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => toggleChartYear(yr)}
                        title={`${yr}: ${count} matching orgs`}
                        aria-label={`Toggle year ${yr} (${count} orgs)`}
                        aria-pressed={selected}
                        className="group flex h-full min-w-[22px] flex-1 shrink-0 flex-col items-center justify-end gap-0.5"
                      >
                        <div
                          className={cn(
                            "w-full rounded-t-sm transition-all",
                            selected
                              ? facets.yearMode === "none"
                                ? "bg-destructive"
                                : "bg-primary"
                              : count === 0
                                ? "bg-muted"
                                : "bg-primary/35 group-hover:bg-primary/70"
                          )}
                          style={{ height: `${hPct}%` }}
                        />
                        <span className="font-mono text-[9px] text-muted-foreground tabular-nums">
                          {String(yr).slice(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Toolbar: result status + sort + view mode */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-muted-foreground">
              <ListFilter className="size-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {loading
                  ? "Loading organizations..."
                  : `${sortedResults.length} organization${sortedResults.length === 1 ? "" : "s"}`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Select
                value={`${sortField}:${sortDir}`}
                onValueChange={(val) => {
                  if (!val) return;
                  const [f, d] = val.split(":");
                  setSortField(f as SortField);
                  setSortDir((d as SortDir) || "desc");
                }}
              >
                <SelectTrigger size="sm" className="w-44 text-xs" aria-label="Sort organizations">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hits:desc">
                    {hasTextQuery ? "Most Hits" : "Most Scoped Projects"}
                  </SelectItem>
                  <SelectItem value="matchedProjects:desc">Most Matched Projects</SelectItem>
                  <SelectItem value="yearsCount:desc">Most Years Active</SelectItem>
                  <SelectItem value="totalProjects:desc">Most Total Projects</SelectItem>
                  <SelectItem value="avgProjects:asc">Lowest Avg Proj/Yr</SelectItem>
                  <SelectItem value="avgProjects:desc">Highest Avg Proj/Yr</SelectItem>
                  <SelectItem value="streak:desc">Longest Streak</SelectItem>
                  <SelectItem value="lastYear:desc">Most Recent Year</SelectItem>
                  <SelectItem value="name:asc">Name (A–Z)</SelectItem>
                </SelectContent>
              </Select>

              <div
                role="group"
                aria-label="View mode"
                className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
              >
                {(
                  [
                    { id: "cards", icon: LayoutGrid, label: "Cards" },
                    { id: "table", icon: Table2, label: "Table" },
                    { id: "projects", icon: FolderGit2, label: "Projects" },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    aria-pressed={viewMode === id}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      viewMode === id
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results */}
          {loading ? (
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <Skeleton key={i} className="h-48 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <ResultsView
              key={`${debouncedQuery}|${viewMode}|${sortField}|${sortDir}|${facets.years.join(",")}|${facets.categories.join(",")}|${facets.tech.join(",")}|${facets.topics.join(",")}`}
              results={sortedResults}
              viewMode={viewMode}
              allYears={meta?.years ?? []}
              sortField={sortField}
              sortDir={sortDir}
              onSort={handleSort}
              hasTextQuery={hasTextQuery}
              highlightRegex={highlightRegex}
              bookmarks={bookmarks}
              onToggleBookmark={toggleBookmark}
              onSelectOrg={(r) => setSelectedOrgName(r.org.raw.name)}
            />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="mt-8 border-t border-border/70 py-4 text-center text-xs text-muted-foreground">
        Built with Next.js &amp; shadcn/ui · Data sourced from{" "}
        <a
          href="https://www.gsocorganizations.dev/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-foreground"
        >
          gsocorganizations.dev
        </a>{" "}
        · Shortcuts: <kbd className="rounded border border-border px-1 font-mono text-[10px]">/</kbd>{" "}
        search, <kbd className="rounded border border-border px-1 font-mono text-[10px]">1/2/3</kbd>{" "}
        views
      </footer>

      {/* Org Detail Slide-Over */}
      <OrgDetailSheet
        result={selectedOrgResult}
        allYears={meta?.years ?? []}
        highlightRegex={highlightRegex}
        hasTextQuery={hasTextQuery}
        isBookmarked={selectedOrgResult ? bookmarks.has(selectedOrgResult.org.raw.name) : false}
        onToggleBookmark={toggleBookmark}
        onClose={() => setSelectedOrgName(null)}
        onFilterTech={(t) => {
          setFacets((prev) =>
            prev.tech.some((x) => x.toLowerCase() === t.toLowerCase())
              ? prev
              : { ...prev, tech: [...prev.tech, t] }
          );
          setSelectedOrgName(null);
        }}
        onFilterTopic={(t) => {
          setFacets((prev) =>
            prev.topics.some((x) => x.toLowerCase() === t.toLowerCase())
              ? prev
              : { ...prev, topics: [...prev.topics, t] }
          );
          setSelectedOrgName(null);
        }}
      />
    </div>
  );
}
