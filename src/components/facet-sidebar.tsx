"use client";

import * as React from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { DatasetMeta, FacetFilters, TagMatchMode, YearMatchMode } from "@/lib/types";

interface FacetSidebarProps {
  meta: DatasetMeta;
  facets: FacetFilters;
  onChange: (next: FacetFilters) => void;
  onReset: () => void;
  activeCount: number;
  bookmarkCount: number;
  availableCategoryCounts: Map<string, number>;
}

export function FacetSidebar({
  meta,
  facets,
  onChange,
  onReset,
  activeCount,
  bookmarkCount,
  availableCategoryCounts,
}: FacetSidebarProps) {
  const [techSearch, setTechSearch] = React.useState("");
  const [topicSearch, setTopicSearch] = React.useState("");

  const toggleYear = (yr: number) => {
    const exists = facets.years.includes(yr);
    const years = exists
      ? facets.years.filter((y) => y !== yr)
      : [...facets.years, yr].sort((a, b) => a - b);
    onChange({ ...facets, years });
  };

  const toggleCategory = (cat: string) => {
    const exists = facets.categories.includes(cat);
    onChange({
      ...facets,
      categories: exists
        ? facets.categories.filter((c) => c !== cat)
        : [...facets.categories, cat],
    });
  };

  const toggleTag = (key: "tech" | "topics", value: string) => {
    const current = facets[key];
    const lower = value.toLowerCase();
    const exists = current.some((x) => x.toLowerCase() === lower);
    onChange({
      ...facets,
      [key]: exists ? current.filter((x) => x.toLowerCase() !== lower) : [...current, value],
    });
  };

  const filteredTech = React.useMemo(() => {
    const q = techSearch.trim().toLowerCase();
    const list = meta.technologies;
    if (!q) return list.slice(0, 28);
    return list.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 40);
  }, [meta.technologies, techSearch]);

  const filteredTopics = React.useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    const list = meta.topics;
    if (!q) return list.slice(0, 24);
    return list.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 40);
  }, [meta.topics, topicSearch]);

  return (
    <div className="space-y-5 text-sm">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">Filters</h2>
          {activeCount > 0 && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[11px] tabular-nums">
              {activeCount}
            </Badge>
          )}
        </div>
        {activeCount > 0 && (
          <Button variant="ghost" size="xs" onClick={onReset} className="text-muted-foreground">
            <RotateCcw className="size-3" />
            Reset
          </Button>
        )}
      </div>

      {/* Quick toggles */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="facet-bookmarked" className="cursor-pointer text-xs font-medium">
            Bookmarked only ({bookmarkCount})
          </Label>
          <Switch
            id="facet-bookmarked"
            checked={facets.bookmarkedOnly}
            onCheckedChange={(checked) => onChange({ ...facets, bookmarkedOnly: Boolean(checked) })}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="facet-proj-match" className="cursor-pointer text-xs font-medium">
            Require project match
          </Label>
          <Switch
            id="facet-proj-match"
            checked={facets.requireProjectMatch}
            onCheckedChange={(checked) =>
              onChange({ ...facets, requireProjectMatch: Boolean(checked) })
            }
          />
        </div>
      </div>

      <Separator />

      {/* Years */}
      <fieldset className="space-y-2.5">
        <div className="flex items-center justify-between">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Years Active
          </legend>
          {facets.years.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...facets, years: [] })}
              className="text-[11px] text-primary hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 rounded-lg border border-border bg-muted/40 p-0.5 text-[11px]">
          {(["any", "all", "none"] as YearMatchMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChange({ ...facets, yearMode: mode })}
              className={cn(
                "rounded-md py-1 font-medium capitalize transition-colors",
                facets.yearMode === mode
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {meta.years.map((yr) => {
            const selected = facets.years.includes(yr);
            return (
              <button
                key={yr}
                type="button"
                onClick={() => toggleYear(yr)}
                aria-pressed={selected}
                className={cn(
                  "rounded-md border px-2 py-1 font-mono text-xs tabular-nums transition-colors",
                  selected
                    ? facets.yearMode === "none"
                      ? "border-destructive bg-destructive text-destructive-foreground"
                      : "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent"
                )}
              >
                {yr}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Separator />

      {/* Participation & Competition Metrics */}
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Participation & Size
        </p>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span>Years participated</span>
            <span className="font-mono text-muted-foreground tabular-nums">
              {facets.yearsCountRange[0]}–{Math.min(facets.yearsCountRange[1], meta.years.length)} yrs
            </span>
          </div>
          <Slider
            min={1}
            max={meta.years.length}
            step={1}
            value={[
              facets.yearsCountRange[0],
              Math.min(facets.yearsCountRange[1], meta.years.length),
            ]}
            onValueChange={(val) => {
              if (Array.isArray(val) && val.length === 2) {
                onChange({ ...facets, yearsCountRange: [val[0], val[1]] });
              }
            }}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span>Avg projects / year</span>
            <span className="font-mono text-muted-foreground tabular-nums">
              {facets.avgProjectsRange[0]}–
              {facets.avgProjectsRange[1] >= 80 ? "80+" : facets.avgProjectsRange[1]}
            </span>
          </div>
          <Slider
            min={0}
            max={80}
            step={1}
            value={facets.avgProjectsRange}
            onValueChange={(val) => {
              if (Array.isArray(val) && val.length === 2) {
                onChange({ ...facets, avgProjectsRange: [val[0], val[1]] });
              }
            }}
          />
          <p className="text-[11px] text-muted-foreground">
            Lower avg projects can indicate smaller, niche orgs.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="min-total-projects" className="text-[11px] text-muted-foreground">
              Min total projects
            </Label>
            <Input
              id="min-total-projects"
              type="number"
              min={0}
              value={facets.minTotalProjects || ""}
              placeholder="0"
              onChange={(e) =>
                onChange({ ...facets, minTotalProjects: Math.max(0, Number(e.target.value) || 0) })
              }
              className="h-7 font-mono text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="min-streak" className="text-[11px] text-muted-foreground">
              Min recent streak
            </Label>
            <Input
              id="min-streak"
              type="number"
              min={0}
              max={meta.years.length}
              value={facets.minStreak || ""}
              placeholder="0"
              onChange={(e) =>
                onChange({ ...facets, minStreak: Math.max(0, Number(e.target.value) || 0) })
              }
              className="h-7 font-mono text-xs tabular-nums"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Categories */}
      <fieldset className="space-y-2">
        <div className="flex items-center justify-between">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Categories
          </legend>
          {facets.categories.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...facets, categories: [] })}
              className="text-[11px] text-primary hover:underline"
            >
              Clear
            </button>
          )}
        </div>
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
          {meta.categories.map((cat) => {
            const checked = facets.categories.includes(cat.name);
            const liveCount = availableCategoryCounts.get(cat.name) ?? 0;
            return (
              <label
                key={cat.name}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted/70"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleCategory(cat.name)}
                  />
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {liveCount}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <Separator />

      {/* Technologies */}
      <fieldset className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Technologies
          </legend>
          <div className="flex rounded border border-border bg-muted/40 p-0.5 text-[10px]">
            {(["any", "all"] as TagMatchMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ ...facets, techMode: m })}
                className={cn(
                  "rounded px-1.5 py-0.5 font-medium uppercase",
                  facets.techMode === m
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {facets.tech.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {facets.tech.map((t) => (
              <Badge
                key={t}
                variant="default"
                className="gap-1 pr-1 text-[11px]"
              >
                {t}
                <button
                  type="button"
                  onClick={() => toggleTag("tech", t)}
                  aria-label={`Remove technology ${t}`}
                  className="rounded-full p-0.5 hover:bg-white/20"
                >
                  <X className="size-2.5" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2 size-3.5 text-muted-foreground" />
          <Input
            value={techSearch}
            onChange={(e) => setTechSearch(e.target.value)}
            placeholder="Filter technologies..."
            className="h-7 pl-7 text-xs"
          />
        </div>
        <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto pr-1">
          {filteredTech.map((t) => {
            const active = facets.tech.some((x) => x.toLowerCase() === t.name.toLowerCase());
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => toggleTag("tech", t.name)}
                aria-pressed={active}
                className={cn(
                  "rounded border px-1.5 py-0.5 text-[11px] transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:bg-accent"
                )}
              >
                {t.name} <span className="opacity-60 tabular-nums">{t.count}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <Separator />

      {/* Topics */}
      <fieldset className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Topics
          </legend>
          <div className="flex rounded border border-border bg-muted/40 p-0.5 text-[10px]">
            {(["any", "all"] as TagMatchMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ ...facets, topicMode: m })}
                className={cn(
                  "rounded px-1.5 py-0.5 font-medium uppercase",
                  facets.topicMode === m
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {facets.topics.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {facets.topics.map((t) => (
              <Badge key={t} variant="secondary" className="gap-1 pr-1 text-[11px]">
                {t}
                <button
                  type="button"
                  onClick={() => toggleTag("topics", t)}
                  aria-label={`Remove topic ${t}`}
                  className="rounded-full p-0.5 hover:bg-foreground/10"
                >
                  <X className="size-2.5" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2 size-3.5 text-muted-foreground" />
          <Input
            value={topicSearch}
            onChange={(e) => setTopicSearch(e.target.value)}
            placeholder="Filter topics..."
            className="h-7 pl-7 text-xs"
          />
        </div>
        <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto pr-1">
          {filteredTopics.map((t) => {
            const active = facets.topics.some((x) => x.toLowerCase() === t.name.toLowerCase());
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => toggleTag("topics", t.name)}
                aria-pressed={active}
                className={cn(
                  "rounded border px-1.5 py-0.5 text-[11px] transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:bg-accent"
                )}
              >
                {t.name} <span className="opacity-60 tabular-nums">{t.count}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <Separator />

      {/* Resources */}
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Resources Available
        </legend>
        {(
          [
            ["hasIdeas", "Has Ideas List URL"],
            ["hasGuide", "Has Contributor Guide"],
            ["hasBlog", "Has Blog URL"],
            ["hasEmail", "Has Contact Email"],
            ["hasIrc", "Has IRC / Chat Channel"],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-0.5 text-xs hover:bg-muted/70"
          >
            <Checkbox
              checked={facets[key]}
              onCheckedChange={(checked) => onChange({ ...facets, [key]: Boolean(checked) })}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
