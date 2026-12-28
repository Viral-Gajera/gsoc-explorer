"use client";

import * as React from "react";
import {
  AlertCircle,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  Link2,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { ParseResult, QueryToken } from "@/lib/query-engine";
import { QUERY_PRESETS, SYNTAX_REFERENCE } from "@/lib/presets";
import type { SavedQuery } from "@/lib/types";

interface QueryBarProps {
  query: string;
  onChange: (q: string) => void;
  parsed: ParseResult;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  savedQueries: SavedQuery[];
  onSaveQuery: (name: string) => void;
  onLoadSaved: (sq: SavedQuery) => void;
  onDeleteSaved: (id: string) => void;
  onCopyShareLink: () => void;
  shareCopied: boolean;
  onSelectPreset: (query: string) => void;
}

function tokenStyle(tok: QueryToken): string {
  switch (tok.type) {
    case "AND":
    case "OR":
      return "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 font-semibold";
    case "NOT":
      return "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25 font-semibold";
    case "FIELD_OP":
      return "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25 font-medium";
    case "REGEX":
      return "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25";
    case "STRING":
      return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
    case "LPAREN":
    case "RPAREN":
      return "bg-muted text-muted-foreground border-border font-bold";
    default:
      return "bg-secondary text-secondary-foreground border-border";
  }
}

export function QueryBar({
  query,
  onChange,
  parsed,
  inputRef,
  savedQueries,
  onSaveQuery,
  onLoadSaved,
  onDeleteSaved,
  onCopyShareLink,
  shareCopied,
  onSelectPreset,
}: QueryBarProps) {
  const [saveName, setSaveName] = React.useState("");
  const [saveOpen, setSaveOpen] = React.useState(false);

  const insertSnippet = (snippet: string) => {
    const trimmed = query.trim();
    const next = trimmed ? `${trimmed} ${snippet}` : snippet;
    onChange(next);
    inputRef.current?.focus();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onSaveQuery(saveName.trim() || query.trim().slice(0, 36));
    setSaveName("");
    setSaveOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* Main Query Editor Box */}
      <div
        className={cn(
          "relative rounded-xl border bg-card shadow-xs transition-all",
          parsed.error
            ? "border-destructive/70 ring-3 ring-destructive/15"
            : "border-border focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/15"
        )}
      >
        <div className="flex items-start gap-2.5 p-3">
          <Search
            className={cn(
              "mt-1 size-4 shrink-0",
              parsed.error ? "text-destructive" : "text-muted-foreground"
            )}
            aria-hidden="true"
          />
          <label htmlFor="search-query-input" className="visually-hidden">
            Advanced GSoC Search Query
          </label>
          <textarea
            ref={inputRef}
            id="search-query-input"
            value={query}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            rows={query.length > 90 || query.includes("\n") ? 2 : 1}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="none"
            enterKeyHint="search"
            aria-invalid={Boolean(parsed.error)}
            aria-describedby="query-status-msg"
            placeholder="Try: (tech:react OR tech:nextjs) AND year:2023..2026 NOT tech:c++"
            className="w-full resize-none bg-transparent font-mono text-sm leading-6 text-foreground placeholder:text-muted-foreground/75 focus:outline-none"
          />
          <div className="flex shrink-0 items-center gap-1">
            {query && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  onChange("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear query"
              >
                <X className="size-3.5" />
              </Button>
            )}
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Bottom toolbar: syntax status + quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/35 px-3 py-1.5">
          <div id="query-status-msg" className="flex min-w-0 items-center gap-1.5 text-xs">
            {parsed.error ? (
              <span className="flex items-center gap-1.5 text-destructive font-medium">
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {parsed.error.message} (col {parsed.error.pos + 1})
                </span>
              </span>
            ) : query.trim() ? (
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Valid query · {parsed.tokens.length} tokens</span>
              </span>
            ) : (
              <span className="text-muted-foreground">
                Supports <code className="font-mono text-foreground/80">AND</code>{" "}
                <code className="font-mono text-foreground/80">OR</code>{" "}
                <code className="font-mono text-foreground/80">NOT</code>{" "}
                <code className="font-mono text-foreground/80">( )</code>{" "}
                <code className="font-mono text-foreground/80">/regex/i</code>{" "}
                <code className="font-mono text-foreground/80">field:val</code>{" "}
                <code className="font-mono text-foreground/80">year:2022..2026</code>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Save Query */}
            <Popover open={saveOpen} onOpenChange={setSaveOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={!query.trim() || Boolean(parsed.error)}
                  />
                }
              >
                <BookmarkPlus className="size-3.5" />
                <span className="hidden sm:inline">Save</span>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-3">
                <form onSubmit={handleSave} className="space-y-2.5">
                  <p className="text-xs font-semibold">Save current query</p>
                  <Input
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="e.g. Low-comp React orgs"
                    className="h-8 text-xs"
                    autoFocus
                  />
                  <div className="flex justify-end gap-1.5">
                    <Button type="button" variant="ghost" size="xs" onClick={() => setSaveOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="xs">
                      Save query
                    </Button>
                  </div>
                </form>
              </PopoverContent>
            </Popover>

            {/* Saved queries dropdown */}
            {savedQueries.length > 0 && (
              <Popover>
                <PopoverTrigger render={<Button variant="ghost" size="xs" />}>
                  <Sparkles className="size-3.5" />
                  <span>Saved ({savedQueries.length})</span>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-2">
                  <p className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                    Saved Queries
                  </p>
                  <div className="max-h-60 space-y-1 overflow-y-auto">
                    {savedQueries.map((sq) => (
                      <div
                        key={sq.id}
                        className="group flex items-start justify-between gap-2 rounded-md p-2 hover:bg-muted"
                      >
                        <button
                          type="button"
                          onClick={() => onLoadSaved(sq)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-medium">{sq.name}</div>
                          <div className="truncate font-mono text-[11px] text-muted-foreground">
                            {sq.query}
                          </div>
                        </button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => onDeleteSaved(sq.id)}
                          aria-label={`Delete saved query ${sq.name}`}
                          className="opacity-60 hover:text-destructive hover:opacity-100"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}

            {/* Share URL */}
            <Button variant="ghost" size="xs" onClick={onCopyShareLink}>
              {shareCopied ? (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="size-3.5" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </Button>

            {/* Cheatsheet Dialog */}
            <Dialog>
              <DialogTrigger render={<Button variant="ghost" size="xs" />}>
                <BookOpen className="size-3.5" />
                <span>Syntax</span>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Query Language Reference</DialogTitle>
                  <DialogDescription>
                    Click any snippet to append it to the query bar. Combines seamlessly with sidebar facets.
                  </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[60vh] pr-3">
                  <div className="space-y-5">
                    {SYNTAX_REFERENCE.map((section) => (
                      <div key={section.group} className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {section.group}
                        </h3>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {section.examples.map((ex) => (
                            <button
                              key={ex.syntax}
                              type="button"
                              onClick={() => insertSnippet(ex.syntax.split("  /  ")[0])}
                              className="flex flex-col items-start rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-left transition-colors hover:border-primary/50 hover:bg-accent"
                            >
                              <code className="font-mono text-xs font-medium text-foreground">
                                {ex.syntax}
                              </code>
                              <span className="text-[11px] text-muted-foreground">{ex.desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Parsed token pills */}
      {query.trim() && parsed.tokens.length > 0 && !parsed.error && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Parsed query tokens">
          <span className="text-[11px] font-medium text-muted-foreground">Parsed:</span>
          {parsed.tokens.map((tok, i) => (
            <span
              key={i}
              className={cn(
                "inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px]",
                tokenStyle(tok)
              )}
            >
              {tok.type === "REGEX"
                ? `/${tok.value}/${tok.flags ?? ""}`
                : tok.type === "STRING"
                  ? `"${tok.value}"`
                  : tok.value}
            </span>
          ))}
        </div>
      )}

      {/* Curated one-click presets */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Presets:</span>
        {QUERY_PRESETS.map((preset) => {
          const active = query.trim() === preset.query.trim();
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.query)}
              title={preset.description}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent"
              )}
            >
              <span>{preset.label}</span>
              <Badge
                variant={active ? "secondary" : "outline"}
                className={cn("px-1 py-0 text-[9px] leading-tight", active && "bg-white/20 text-white border-transparent")}
              >
                {preset.badge}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}
