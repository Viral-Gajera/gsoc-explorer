"use client";

import * as React from "react";
import { ArrowRight, FolderPlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { RULE_FIELD_OPTIONS } from "@/lib/presets";
import { groupToQuery } from "@/lib/query-engine";
import type {
  FilterRule,
  FilterRuleGroup,
  RuleCombinator,
  RuleField,
  RuleOperator,
} from "@/lib/types";

interface RuleBuilderProps {
  rootGroup: FilterRuleGroup;
  onChange: (next: FilterRuleGroup) => void;
  onApplyToQuery: (query: string) => void;
}

let uid = 1;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${uid++}`;

export function createDefaultRule(): FilterRule {
  return { kind: "rule", id: nextId("r"), field: "tech", op: ":", value: "" };
}

export function createInitialRuleGroup(): FilterRuleGroup {
  return {
    kind: "group",
    id: "root",
    combinator: "AND",
    items: [
      { kind: "rule", id: "init-1", field: "tech", op: ":", value: "python" },
      {
        kind: "group",
        id: "init-g1",
        combinator: "OR",
        items: [
          { kind: "rule", id: "init-2", field: "topic", op: ":", value: "machine learning" },
          { kind: "rule", id: "init-3", field: "project", op: "regex", value: "llm|pytorch|tensorflow" },
        ],
      },
      { kind: "rule", id: "init-4", field: "last_year", op: ">=", value: "2024" },
    ],
  };
}

function getOpsForField(field: RuleField): { value: RuleOperator; label: string }[] {
  const meta = RULE_FIELD_OPTIONS.find((f) => f.value === field);
  if (meta?.type === "number") {
    return [
      { value: ":", label: "equals / range (..)" },
      { value: ">=", label: ">=" },
      { value: "<=", label: "<=" },
      { value: ">", label: ">" },
      { value: "<", label: "<" },
      { value: "!=", label: "!=" },
    ];
  }
  if (meta?.type === "flag") {
    return [
      { value: ":", label: "is present" },
      { value: "!=", label: "is missing" },
    ];
  }
  return [
    { value: ":", label: "contains" },
    { value: "=", label: "exact =" },
    { value: "!=", label: "does not match" },
    { value: "regex", label: "matches /regex/" },
  ];
}

function getPlaceholder(field: RuleField, op: RuleOperator): string {
  if (op === "regex") return "react|vue|svelte";
  switch (field) {
    case "year":
      return "2026 or 2021..2026";
    case "years_count":
      return "5";
    case "avg_projects":
      return "4";
    case "projects":
      return "20";
    case "first_year":
    case "last_year":
      return "2024";
    case "streak":
      return "3";
    case "has":
      return "ideas, guide, blog, irc, email, code_url";
    case "tech":
      return "typescript";
    case "topic":
      return "security";
    case "category":
      return "Web";
    default:
      return "value...";
  }
}

interface GroupEditorProps {
  group: FilterRuleGroup;
  depth: number;
  onUpdate: (next: FilterRuleGroup) => void;
  onRemove?: () => void;
}

function GroupEditor({ group, depth, onUpdate, onRemove }: GroupEditorProps) {
  const combinatorColor =
    group.combinator === "AND"
      ? "border-l-blue-500/70 bg-blue-500/[0.03]"
      : group.combinator === "OR"
        ? "border-l-amber-500/70 bg-amber-500/[0.03]"
        : "border-l-rose-500/70 bg-rose-500/[0.03]";

  const updateItem = (id: string, nextItem: FilterRule | FilterRuleGroup) => {
    onUpdate({
      ...group,
      items: group.items.map((it) => (it.id === id ? nextItem : it)),
    });
  };

  const removeItem = (id: string) => {
    onUpdate({
      ...group,
      items: group.items.filter((it) => it.id !== id),
    });
  };

  const addRule = () => {
    onUpdate({ ...group, items: [...group.items, createDefaultRule()] });
  };

  const addSubgroup = () => {
    onUpdate({
      ...group,
      items: [
        ...group.items,
        {
          kind: "group",
          id: nextId("g"),
          combinator: group.combinator === "AND" ? "OR" : "AND",
          items: [createDefaultRule()],
        },
      ],
    });
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-border p-3 space-y-2.5",
        depth > 0 && `border-l-4 ${combinatorColor}`
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Match</span>
          <Select
            value={group.combinator}
            onValueChange={(val) => {
              if (val === "AND" || val === "OR" || val === "NOT") {
                onUpdate({ ...group, combinator: val as RuleCombinator });
              }
            }}
          >
            <SelectTrigger size="sm" className="w-32 font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AND">ALL (AND)</SelectItem>
              <SelectItem value="OR">ANY (OR)</SelectItem>
              <SelectItem value="NOT">NONE (NOT)</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground">of the following rules:</span>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="outline" size="xs" onClick={addRule}>
            <Plus className="size-3" />
            Rule
          </Button>
          {depth < 3 && (
            <Button variant="outline" size="xs" onClick={addSubgroup}>
              <FolderPlus className="size-3" />
              Group
            </Button>
          )}
          {onRemove && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onRemove}
              aria-label="Remove rule group"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {group.items.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground italic">
          No rules in this group yet. Add a rule above.
        </p>
      ) : (
        <div className="space-y-2">
          {group.items.map((item) =>
            item.kind === "group" ? (
              <GroupEditor
                key={item.id}
                group={item}
                depth={depth + 1}
                onUpdate={(next) => updateItem(item.id, next)}
                onRemove={() => removeItem(item.id)}
              />
            ) : (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-card p-2 sm:flex-nowrap"
              >
                <Select
                  value={item.field}
                  onValueChange={(val) => {
                    if (!val) return;
                    const nextField = val as RuleField;
                    const ops = getOpsForField(nextField);
                    const nextOp = ops.some((o) => o.value === item.op) ? item.op : ops[0].value;
                    updateItem(item.id, { ...item, field: nextField, op: nextOp });
                  }}
                >
                  <SelectTrigger size="sm" className="w-full sm:w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RULE_FIELD_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={item.op}
                  onValueChange={(val) => {
                    if (!val) return;
                    updateItem(item.id, { ...item, op: val as RuleOperator });
                  }}
                >
                  <SelectTrigger size="sm" className="w-full sm:w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {getOpsForField(item.field).map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {item.field === "has" ? (
                  <Select
                    value={item.value || "ideas"}
                    onValueChange={(val) => {
                      if (!val) return;
                      updateItem(item.id, { ...item, value: val });
                    }}
                  >
                    <SelectTrigger size="sm" className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ideas">Ideas page</SelectItem>
                      <SelectItem value="guide">Contributor guide</SelectItem>
                      <SelectItem value="blog">Blog</SelectItem>
                      <SelectItem value="irc">IRC / Chat</SelectItem>
                      <SelectItem value="email">Contact email</SelectItem>
                      <SelectItem value="twitter">Twitter / X</SelectItem>
                      <SelectItem value="mailing_list">Mailing list</SelectItem>
                      <SelectItem value="code_url">Project code URLs</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={item.value}
                    onChange={(e) => updateItem(item.id, { ...item, value: e.target.value })}
                    placeholder={getPlaceholder(item.field, item.op)}
                    className="h-7 flex-1 min-w-32 font-mono text-xs"
                  />
                )}

                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => removeItem(item.id)}
                  aria-label="Remove rule"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function RuleBuilder({ rootGroup, onChange, onApplyToQuery }: RuleBuilderProps) {
  const compiledQuery = React.useMemo(() => groupToQuery(rootGroup), [rootGroup]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Visual Nested Query Builder</h2>
          <p className="text-xs text-muted-foreground">
            Compose arbitrarily deep AND / OR / NOT groups and compile straight into the query bar.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onChange({ kind: "group", id: "root", combinator: "AND", items: [createDefaultRule()] })
            }
          >
            Reset
          </Button>
          <Button
            size="sm"
            disabled={!compiledQuery}
            onClick={() => onApplyToQuery(compiledQuery)}
          >
            Apply to Query Bar
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </div>

      <GroupEditor group={rootGroup} depth={0} onUpdate={onChange} />

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Compiled Query
        </span>
        <code className="flex-1 break-all font-mono text-xs text-foreground">
          {compiledQuery || "(add rules above)"}
        </code>
      </div>
    </div>
  );
}
