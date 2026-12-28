import type {
  FacetFilters,
  FilterRule,
  FilterRuleGroup,
  IndexedOrg,
  IndexedProject,
  OrgMatchResult,
} from "./types";

// ---------------------------------------------------------------------------
// AST Types
// ---------------------------------------------------------------------------

export type TextOp = ":" | "=" | "!=" | "~";
export type NumOp = ":" | "=" | "!=" | ">" | ">=" | "<" | "<=";

export type AstNode =
  | { type: "and"; left: AstNode; right: AstNode }
  | { type: "or"; left: AstNode; right: AstNode }
  | { type: "not"; operand: AstNode }
  | {
      type: "term";
      field: string; // canonical field name
      op: string;
      rawValue: string;
      isPhrase: boolean;
      isRegex: boolean;
      isWildcard: boolean;
      regex?: RegExp;
      rangeMin?: number;
      rangeMax?: number;
      numVal?: number;
    };

export interface QueryToken {
  type: "LPAREN" | "RPAREN" | "AND" | "OR" | "NOT" | "FIELD_OP" | "STRING" | "REGEX" | "WORD";
  value: string;
  flags?: string;
  start: number;
  end: number;
}

export interface ParseError {
  message: string;
  pos: number;
}

export interface ParseResult {
  ast: AstNode | null;
  error: ParseError | null;
  tokens: QueryToken[];
  positiveTerms: string[]; // literal substrings for highlighting
  positiveRegexes: RegExp[]; // regexes for highlighting
  hitsConstraint?: { op: NumOp; val: number; rangeMax?: number };
  yearHints: number[]; // explicit positive year filters for highlighting
}

// ---------------------------------------------------------------------------
// Field Aliases & Helpers
// ---------------------------------------------------------------------------

const FIELD_ALIASES: Record<string, string> = {
  any: "any",
  all: "any",
  q: "any",
  name: "name",
  org: "name",
  desc: "desc",
  description: "desc",
  cat: "category",
  category: "category",
  tech: "tech",
  technology: "tech",
  technologies: "tech",
  skill: "tech",
  skills: "tech",
  stack: "tech",
  topic: "topic",
  topics: "topic",
  tag: "topic",
  tags: "topic",
  project: "project",
  projects_text: "project",
  proj: "project",
  title: "title",
  student: "student",
  url: "url",
  site: "url",
  website: "url",
  code: "code_url",
  code_url: "code_url",
  email: "email",
  year: "year",
  yr: "year",
  y: "year",
  years_count: "years_count",
  yc: "years_count",
  appearances: "years_count",
  editions: "years_count",
  projects: "projects",
  proj_count: "projects",
  num_projects: "projects",
  tp: "projects",
  avg: "avg_projects",
  avg_projects: "avg_projects",
  ap: "avg_projects",
  first: "first_year",
  first_year: "first_year",
  fy: "first_year",
  last: "last_year",
  last_year: "last_year",
  ly: "last_year",
  streak: "streak",
  sk: "streak",
  has: "has",
  hits: "hits",
  matches: "hits",
};

const NUMERIC_FIELDS = new Set([
  "year",
  "years_count",
  "projects",
  "avg_projects",
  "first_year",
  "last_year",
  "streak",
  "hits",
]);

const PROJECT_LEVEL_FIELDS = new Set(["project", "title", "student", "code_url"]);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function wildcardToRegex(pattern: string): RegExp {
  const escaped = pattern
    .split(/(\*|\?)/)
    .map((part) => {
      if (part === "*") return ".*";
      if (part === "?") return ".";
      return escapeRegex(part);
    })
    .join("");
  return new RegExp(escaped, "i");
}

function safeCreateRegex(pattern: string, flags?: string): RegExp {
  const cleanFlags = (flags ?? "i").replace(/[^ims]/g, "");
  return new RegExp(pattern, cleanFlags.includes("i") ? cleanFlags : `${cleanFlags}i`);
}

function countOccurrences(text: string, needleL: string): number {
  if (!text || !needleL) return 0;
  let count = 0;
  let idx = 0;
  while (true) {
    idx = text.indexOf(needleL, idx);
    if (idx === -1) break;
    count++;
    idx += Math.max(1, needleL.length);
  }
  return count;
}

function countRegexMatches(text: string, rx: RegExp): number {
  if (!text) return 0;
  const flags = rx.flags.includes("g") ? rx.flags : `${rx.flags}g`;
  const globalRx = new RegExp(rx.source, flags);
  let count = 0;
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = globalRx.exec(text)) !== null && guard < 500) {
    count++;
    if (m[0].length === 0) globalRx.lastIndex++;
    guard++;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Lexer
// ---------------------------------------------------------------------------

export function tokenizeQuery(input: string): { tokens: QueryToken[]; error: ParseError | null } {
  const tokens: QueryToken[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Parens
    if (ch === "(") {
      tokens.push({ type: "LPAREN", value: "(", start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "RPAREN", value: ")", start: i, end: i + 1 });
      i++;
      continue;
    }

    // Logical shorthand operators
    if (ch === "&" && input[i + 1] === "&") {
      tokens.push({ type: "AND", value: "&&", start: i, end: i + 2 });
      i += 2;
      continue;
    }
    if (ch === "|" && input[i + 1] === "|") {
      tokens.push({ type: "OR", value: "||", start: i, end: i + 2 });
      i += 2;
      continue;
    }
    if (ch === "!" && input[i + 1] !== "=") {
      tokens.push({ type: "NOT", value: "!", start: i, end: i + 1 });
      i++;
      continue;
    }

    // Leading negation dash (-term, -"phrase", -field:val)
    if (
      ch === "-" &&
      (tokens.length === 0 ||
        ["LPAREN", "AND", "OR", "NOT"].includes(tokens[tokens.length - 1].type) ||
        /\s/.test(input[i - 1] ?? " ")) &&
      i + 1 < n &&
      !/\s/.test(input[i + 1])
    ) {
      tokens.push({ type: "NOT", value: "-", start: i, end: i + 1 });
      i++;
      continue;
    }

    // Quoted string
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++;
      let val = "";
      let closed = false;
      while (i < n) {
        if (input[i] === "\\" && i + 1 < n) {
          val += input[i + 1];
          i += 2;
          continue;
        }
        if (input[i] === quote) {
          i++;
          closed = true;
          break;
        }
        val += input[i++];
      }
      if (!closed) {
        return { tokens, error: { message: `Unterminated quote (${quote})`, pos: start } };
      }
      tokens.push({ type: "STRING", value: val, start, end: i });
      continue;
    }

    // Regex literal /pattern/flags
    if (ch === "/") {
      const start = i;
      i++;
      let pattern = "";
      let closed = false;
      while (i < n) {
        if (input[i] === "\\" && i + 1 < n) {
          pattern += input[i] + input[i + 1];
          i += 2;
          continue;
        }
        if (input[i] === "/") {
          i++;
          closed = true;
          break;
        }
        pattern += input[i++];
      }
      if (!closed) {
        return { tokens, error: { message: "Unterminated regex literal '/'", pos: start } };
      }
      let flags = "";
      while (i < n && /[a-z]/i.test(input[i])) {
        flags += input[i++];
      }
      // Validate regex early
      try {
        safeCreateRegex(pattern, flags);
      } catch (err) {
        return {
          tokens,
          error: {
            message: `Invalid regex /${pattern}/${flags}: ${err instanceof Error ? err.message : "syntax error"}`,
            pos: start,
          },
        };
      }
      tokens.push({ type: "REGEX", value: pattern, flags, start, end: i });
      continue;
    }

    // Field + operator check (e.g., tech:, year>=, avg_projects!=, name~)
    const fieldSlice = input.slice(i);
    const fieldMatch = fieldSlice.match(/^([a-z_][a-z0-9_]*)(>=|<=|!=|:|=|>|<|~)/i);
    if (fieldMatch && FIELD_ALIASES[fieldMatch[1].toLowerCase()]) {
      const start = i;
      const full = fieldMatch[0];
      tokens.push({ type: "FIELD_OP", value: full, start, end: start + full.length });
      i += full.length;
      continue;
    }

    // Plain word (stops on whitespace or parens)
    const start = i;
    let word = "";
    while (i < n && !/[\s()]/.test(input[i])) {
      if (input[i] === "&" && input[i + 1] === "&") break;
      if (input[i] === "|" && input[i + 1] === "|") break;
      word += input[i++];
    }

    const upper = word.toUpperCase();
    if (upper === "AND") {
      tokens.push({ type: "AND", value: word, start, end: i });
    } else if (upper === "OR") {
      tokens.push({ type: "OR", value: word, start, end: i });
    } else if (upper === "NOT") {
      tokens.push({ type: "NOT", value: word, start, end: i });
    } else {
      tokens.push({ type: "WORD", value: word, start, end: i });
    }
  }

  return { tokens, error: null };
}

// ---------------------------------------------------------------------------
// Recursive-Descent Parser
// Grammar:
//   expr       := or_expr EOF
//   or_expr    := and_expr ( OR and_expr )*
//   and_expr   := unary_expr ( (AND | implicit) unary_expr )*
//   unary_expr := NOT unary_expr | primary
//   primary    := LPAREN or_expr RPAREN | FIELD_OP value | STRING | REGEX | WORD
// ---------------------------------------------------------------------------

export function parseQuery(rawQuery: string): ParseResult {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return {
      ast: null,
      error: null,
      tokens: [],
      positiveTerms: [],
      positiveRegexes: [],
      yearHints: [],
    };
  }

  const { tokens, error: lexError } = tokenizeQuery(trimmed);
  if (lexError) {
    return {
      ast: null,
      error: lexError,
      tokens,
      positiveTerms: [],
      positiveRegexes: [],
      yearHints: [],
    };
  }

  if (tokens.length === 0) {
    return {
      ast: null,
      error: null,
      tokens,
      positiveTerms: [],
      positiveRegexes: [],
      yearHints: [],
    };
  }

  let pos = 0;
  let error: ParseError | null = null;
  let hitsConstraint: ParseResult["hitsConstraint"];

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): AstNode | null {
    let left = parseAnd();
    if (!left) return null;
    while (peek()?.type === "OR") {
      consume();
      const right = parseAnd();
      if (!right) {
        error = { message: "Expected term after OR", pos: peek()?.start ?? trimmed.length };
        return null;
      }
      left = { type: "or", left, right };
    }
    return left;
  }

  function startsPrimary(tok: QueryToken | undefined): boolean {
    if (!tok) return false;
    return (
      tok.type === "LPAREN" ||
      tok.type === "NOT" ||
      tok.type === "FIELD_OP" ||
      tok.type === "STRING" ||
      tok.type === "REGEX" ||
      tok.type === "WORD"
    );
  }

  function parseAnd(): AstNode | null {
    let left = parseUnary();
    if (!left) return null;
    while (peek()) {
      const next = peek();
      if (next.type === "AND") {
        consume();
        const right = parseUnary();
        if (!right) {
          error = { message: "Expected term after AND", pos: peek()?.start ?? trimmed.length };
          return null;
        }
        left = { type: "and", left, right };
      } else if (startsPrimary(next)) {
        // Implicit AND
        const right = parseUnary();
        if (!right) return null;
        left = { type: "and", left, right };
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): AstNode | null {
    if (peek()?.type === "NOT") {
      const notTok = consume();
      const operand = parseUnary();
      if (!operand) {
        error = { message: `Expected term after ${notTok.value}`, pos: notTok.end };
        return null;
      }
      return { type: "not", operand };
    }
    return parsePrimary();
  }

  function buildTerm(field: string, op: string, tok: QueryToken): AstNode | null {
    const rawValue = tok.value;
    if (NUMERIC_FIELDS.has(field)) {
      const rangeMatch = rawValue.match(/^(-?\d+(?:\.\d+)?)\.\.(-?\d+(?:\.\d+)?)$/);
      if (rangeMatch) {
        const rangeMin = Number(rangeMatch[1]);
        const rangeMax = Number(rangeMatch[2]);
        if (field === "hits") {
          hitsConstraint = { op: ":", val: rangeMin, rangeMax };
        }
        return {
          type: "term",
          field,
          op: ":",
          rawValue,
          isPhrase: false,
          isRegex: false,
          isWildcard: false,
          rangeMin: Math.min(rangeMin, rangeMax),
          rangeMax: Math.max(rangeMin, rangeMax),
        };
      }
      const numVal = Number(rawValue);
      if (!Number.isFinite(numVal)) {
        error = {
          message: `Field "${field}" expects a number or range (e.g. ${field}:2024 or ${field}:2020..2025)`,
          pos: tok.start,
        };
        return null;
      }
      if (field === "hits") {
        hitsConstraint = { op: op as NumOp, val: numVal };
      }
      return {
        type: "term",
        field,
        op,
        rawValue,
        isPhrase: false,
        isRegex: false,
        isWildcard: false,
        numVal,
      };
    }

    if (tok.type === "REGEX") {
      return {
        type: "term",
        field,
        op,
        rawValue,
        isPhrase: false,
        isRegex: true,
        isWildcard: false,
        regex: safeCreateRegex(rawValue, tok.flags),
      };
    }

    const isPhrase = tok.type === "STRING";
    const isWildcard = !isPhrase && /[*?]/.test(rawValue);
    return {
      type: "term",
      field,
      op,
      rawValue,
      isPhrase,
      isRegex: false,
      isWildcard,
      regex: isWildcard ? wildcardToRegex(rawValue) : undefined,
    };
  }

  function parsePrimary(): AstNode | null {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === "LPAREN") {
      consume();
      if (peek()?.type === "RPAREN") {
        error = { message: "Empty parentheses ()", pos: tok.start };
        return null;
      }
      const inner = parseOr();
      if (!inner) return null;
      if (peek()?.type !== "RPAREN") {
        error = { message: "Missing closing parenthesis ')'", pos: peek()?.start ?? trimmed.length };
        return null;
      }
      consume();
      return inner;
    }

    if (tok.type === "FIELD_OP") {
      consume();
      const match = tok.value.match(/^([a-z_][a-z0-9_]*)(>=|<=|!=|:|=|>|<|~)$/i)!;
      const field = FIELD_ALIASES[match[1].toLowerCase()] ?? "any";
      const op = match[2];
      const valTok = peek();
      if (!valTok || (valTok.type !== "WORD" && valTok.type !== "STRING" && valTok.type !== "REGEX")) {
        error = { message: `Expected value after "${tok.value}"`, pos: tok.end };
        return null;
      }
      consume();
      return buildTerm(field, op, valTok);
    }

    if (tok.type === "STRING" || tok.type === "REGEX" || tok.type === "WORD") {
      consume();
      return buildTerm("any", ":", tok);
    }

    error = { message: `Unexpected token "${tok.value}"`, pos: tok.start };
    return null;
  }

  const ast = parseOr();
  if (!error && pos < tokens.length) {
    error = { message: `Unexpected "${tokens[pos].value}"`, pos: tokens[pos].start };
  }

  const positiveTerms: string[] = [];
  const positiveRegexes: RegExp[] = [];
  const yearHints: number[] = [];

  if (ast && !error) {
    const collect = (node: AstNode, negated: boolean) => {
      if (node.type === "not") {
        collect(node.operand, !negated);
        return;
      }
      if (node.type === "and" || node.type === "or") {
        collect(node.left, negated);
        collect(node.right, negated);
        return;
      }
      if (negated || node.op === "!=") return;
      if (node.field === "year") {
        if (node.numVal !== undefined) yearHints.push(node.numVal);
        if (node.rangeMin !== undefined && node.rangeMax !== undefined) {
          for (let y = Math.ceil(node.rangeMin); y <= Math.floor(node.rangeMax); y++) {
            yearHints.push(y);
          }
        }
        return;
      }
      if (NUMERIC_FIELDS.has(node.field) || node.field === "has") return;
      if (node.regex) {
        positiveRegexes.push(node.regex);
      } else if (node.rawValue.trim()) {
        positiveTerms.push(node.rawValue.trim().toLowerCase());
      }
    };
    collect(ast, false);
  }

  return {
    ast: error ? null : ast,
    error,
    tokens,
    positiveTerms: [...new Set(positiveTerms)],
    positiveRegexes,
    yearHints: [...new Set(yearHints)],
    hitsConstraint,
  };
}

// ---------------------------------------------------------------------------
// Evaluator
// ---------------------------------------------------------------------------

function compareNum(actual: number, op: string, target: number): boolean {
  switch (op) {
    case ":":
    case "=":
      return actual === target;
    case "!=":
      return actual !== target;
    case ">":
      return actual > target;
    case ">=":
      return actual >= target;
    case "<":
      return actual < target;
    case "<=":
      return actual <= target;
    default:
      return actual === target;
  }
}

function matchText(haystack: string, node: Extract<AstNode, { type: "term" }>): boolean {
  if (!haystack) return false;
  if (node.regex) {
    return node.regex.test(haystack);
  }
  const needle = node.rawValue.toLowerCase();
  if (node.op === "=") {
    return haystack === needle;
  }
  return haystack.includes(needle);
}

function matchArray(items: string[], node: Extract<AstNode, { type: "term" }>): boolean {
  if (node.regex) return items.some((x) => node.regex!.test(x));
  const needle = node.rawValue.toLowerCase();
  if (node.op === "=") return items.some((x) => x === needle);
  return items.some((x) => x.includes(needle));
}

function evalHasFlag(org: IndexedOrg, flag: string): boolean {
  const f = flag.toLowerCase();
  switch (f) {
    case "ideas":
    case "ideas_url":
      return Boolean(org.raw.ideas);
    case "guide":
    case "guide_url":
      return Boolean(org.raw.guide);
    case "blog":
    case "blog_url":
      return Boolean(org.raw.blog);
    case "irc":
    case "irc_channel":
    case "chat":
      return Boolean(org.raw.irc);
    case "twitter":
    case "tw":
      return Boolean(org.raw.tw);
    case "email":
    case "contact":
      return Boolean(org.raw.email);
    case "mailing_list":
    case "ml":
      return Boolean(org.raw.ml);
    case "code":
    case "code_url":
      return org.hasCodeUrl;
    default:
      return false;
  }
}

function evalTermOnProject(proj: IndexedProject, node: Extract<AstNode, { type: "term" }>): boolean {
  let matched = false;
  switch (node.field) {
    case "title":
      matched = matchText(proj.titleL, node);
      break;
    case "student":
      matched = matchText(proj.studentL, node);
      break;
    case "code_url":
      matched = matchText(proj.urlL, node);
      break;
    case "project":
    case "any":
      matched = matchText(proj.allL, node);
      break;
    default:
      return false;
  }
  return node.op === "!=" ? !matched : matched;
}

function evalTermOnOrg(
  org: IndexedOrg,
  node: Extract<AstNode, { type: "term" }>,
  activeProjects: IndexedProject[],
  activeYears: number[]
): boolean {
  if (node.field === "hits") {
    // Evaluated after scoring
    return true;
  }

  if (node.field === "has") {
    const val = evalHasFlag(org, node.rawValue);
    return node.op === "!=" ? !val : val;
  }

  if (node.field === "year") {
    if (node.rangeMin !== undefined && node.rangeMax !== undefined) {
      return org.raw.stats.yl.some((y) => y >= node.rangeMin! && y <= node.rangeMax!);
    }
    if (node.numVal !== undefined) {
      if (node.op === "!=") return !org.yearSet.has(node.numVal);
      return org.raw.stats.yl.some((y) => compareNum(y, node.op, node.numVal!));
    }
    return false;
  }

  if (NUMERIC_FIELDS.has(node.field)) {
    const valMap: Record<string, number> = {
      years_count: org.raw.stats.yc,
      projects: activeYears.length > 0 ? activeProjects.length : org.raw.stats.tp,
      avg_projects: org.raw.stats.ap,
      first_year: org.raw.stats.fy,
      last_year: org.raw.stats.ly,
      streak: org.raw.stats.sk,
    };
    const actual = valMap[node.field] ?? 0;
    if (node.rangeMin !== undefined && node.rangeMax !== undefined) {
      return actual >= node.rangeMin && actual <= node.rangeMax;
    }
    if (node.numVal !== undefined) {
      return compareNum(actual, node.op, node.numVal);
    }
    return false;
  }

  let matched = false;
  switch (node.field) {
    case "name":
      matched = matchText(org.nameL, node);
      break;
    case "desc":
      matched = matchText(org.descL, node);
      break;
    case "category":
      matched = matchText(org.catL, node);
      break;
    case "tech":
      matched = matchArray(org.techL, node);
      break;
    case "topic":
      matched = matchArray(org.topicsL, node);
      break;
    case "url":
      matched = matchText(org.urlL, node);
      break;
    case "email":
      matched = matchText(org.emailL, node);
      break;
    case "project":
      matched = activeProjects.some((p) => matchText(p.allL, node));
      break;
    case "title":
      matched = activeProjects.some((p) => matchText(p.titleL, node));
      break;
    case "student":
      matched = activeProjects.some((p) => matchText(p.studentL, node));
      break;
    case "code_url":
      matched = activeProjects.some((p) => matchText(p.urlL, node));
      break;
    case "any":
    default:
      matched =
        matchText(org.metaAllL, node) || activeProjects.some((p) => matchText(p.allL, node));
      break;
  }

  return node.op === "!=" ? !matched : matched;
}

export function evalAstOnOrg(
  node: AstNode,
  org: IndexedOrg,
  activeProjects: IndexedProject[],
  activeYears: number[]
): boolean {
  switch (node.type) {
    case "and":
      return (
        evalAstOnOrg(node.left, org, activeProjects, activeYears) &&
        evalAstOnOrg(node.right, org, activeProjects, activeYears)
      );
    case "or":
      return (
        evalAstOnOrg(node.left, org, activeProjects, activeYears) ||
        evalAstOnOrg(node.right, org, activeProjects, activeYears)
      );
    case "not":
      return !evalAstOnOrg(node.operand, org, activeProjects, activeYears);
    case "term":
      return evalTermOnOrg(org, node, activeProjects, activeYears);
  }
}

function projectMatchesQuery(
  proj: IndexedProject,
  terms: string[],
  regexes: RegExp[],
  ast: AstNode | null
): boolean {
  // Check direct positive term/regex hit first for crisp matched-project lists
  for (const t of terms) {
    if (proj.allL.includes(t)) return true;
  }
  for (const rx of regexes) {
    if (rx.test(proj.allL)) return true;
  }
  // Fallback: if AST only had project-level terms
  if (ast && terms.length === 0 && regexes.length === 0) {
    const check = (n: AstNode): boolean => {
      if (n.type === "term" && PROJECT_LEVEL_FIELDS.has(n.field)) {
        return evalTermOnProject(proj, n);
      }
      if (n.type === "and" || n.type === "or") return check(n.left) || check(n.right);
      return false;
    };
    return check(ast);
  }
  return false;
}

function countAllHitsInText(text: string, terms: string[], regexes: RegExp[]): number {
  let hits = 0;
  for (const t of terms) hits += countOccurrences(text, t);
  for (const rx of regexes) hits += countRegexMatches(text, rx);
  return hits;
}

// ---------------------------------------------------------------------------
// Combined Facets + DSL Evaluator
// ---------------------------------------------------------------------------

export function evaluateQuery(
  orgs: IndexedOrg[],
  parsed: ParseResult,
  facets: FacetFilters,
  bookmarks: Set<string>
): OrgMatchResult[] {
  const results: OrgMatchResult[] = [];
  const hasTextSearch = parsed.positiveTerms.length > 0 || parsed.positiveRegexes.length > 0;
  const yearFilterSet = facets.years.length > 0 ? new Set(facets.years) : null;
  const catFilterSet = facets.categories.length > 0 ? new Set(facets.categories.map((c) => c.toLowerCase())) : null;
  const techFilterL = facets.tech.map((t) => t.toLowerCase());
  const topicFilterL = facets.topics.map((t) => t.toLowerCase());

  for (const org of orgs) {
    // 1. Bookmarks
    if (facets.bookmarkedOnly && !bookmarks.has(org.raw.name)) continue;

    // 2. Resource flags
    if (facets.hasIdeas && !org.raw.ideas) continue;
    if (facets.hasGuide && !org.raw.guide) continue;
    if (facets.hasBlog && !org.raw.blog) continue;
    if (facets.hasEmail && !org.raw.email) continue;
    if (facets.hasIrc && !org.raw.irc) continue;

    // 3. Categories (OR across selected)
    if (catFilterSet && !catFilterSet.has(org.catL)) continue;

    // 4. Years facet
    if (yearFilterSet) {
      if (facets.yearMode === "any") {
        let found = false;
        for (const y of yearFilterSet) {
          if (org.yearSet.has(y)) {
            found = true;
            break;
          }
        }
        if (!found) continue;
      } else if (facets.yearMode === "all") {
        let allFound = true;
        for (const y of yearFilterSet) {
          if (!org.yearSet.has(y)) {
            allFound = false;
            break;
          }
        }
        if (!allFound) continue;
      } else if (facets.yearMode === "none") {
        let anyFound = false;
        for (const y of yearFilterSet) {
          if (org.yearSet.has(y)) {
            anyFound = true;
            break;
          }
        }
        if (anyFound) continue;
      }
    }

    // 5. Technologies facet
    if (techFilterL.length > 0) {
      const ok =
        facets.techMode === "all"
          ? techFilterL.every((t) => org.techL.some((ot) => ot === t || ot.includes(t)))
          : techFilterL.some((t) => org.techL.some((ot) => ot === t || ot.includes(t)));
      if (!ok) continue;
    }

    // 6. Topics facet
    if (topicFilterL.length > 0) {
      const ok =
        facets.topicMode === "all"
          ? topicFilterL.every((t) => org.topicsL.some((ot) => ot === t || ot.includes(t)))
          : topicFilterL.some((t) => org.topicsL.some((ot) => ot === t || ot.includes(t)));
      if (!ok) continue;
    }

    // 7. Numeric range facets
    const s = org.raw.stats;
    if (s.yc < facets.yearsCountRange[0] || s.yc > facets.yearsCountRange[1]) continue;
    if (s.ap < facets.avgProjectsRange[0] || s.ap > facets.avgProjectsRange[1]) continue;
    if (s.tp < facets.minTotalProjects) continue;
    if (s.sk < facets.minStreak) continue;

    // Scope projects by facet years (if mode is "any"/"all") or explicit year hints in DSL
    const effectiveYears: number[] =
      yearFilterSet && facets.yearMode !== "none"
        ? facets.years.filter((y) => org.yearSet.has(y))
        : org.raw.stats.yl;

    const scopedProjects: IndexedProject[] =
      yearFilterSet && facets.yearMode !== "none"
        ? effectiveYears.flatMap((y) => org.projectsByYear.get(y) ?? [])
        : org.allProjects;

    // 8. Evaluate DSL AST
    if (parsed.ast) {
      if (!evalAstOnOrg(parsed.ast, org, scopedProjects, effectiveYears)) continue;
    }

    // 9. Compute hits & matched projects
    let matchedProjects: IndexedProject[] = [];
    let hits = 0;
    const fieldHits = { name: 0, desc: 0, tech: 0, topics: 0, projects: 0 };

    if (hasTextSearch) {
      fieldHits.name = countAllHitsInText(org.nameL, parsed.positiveTerms, parsed.positiveRegexes);
      fieldHits.desc = countAllHitsInText(org.descL, parsed.positiveTerms, parsed.positiveRegexes);
      fieldHits.tech = countAllHitsInText(org.techJoinedL, parsed.positiveTerms, parsed.positiveRegexes);
      fieldHits.topics = countAllHitsInText(org.topicsJoinedL, parsed.positiveTerms, parsed.positiveRegexes);

      const yearMatchedSet = new Set<number>();
      for (const proj of scopedProjects) {
        const pHits = countAllHitsInText(proj.allL, parsed.positiveTerms, parsed.positiveRegexes);
        if (pHits > 0) {
          fieldHits.projects += pHits;
          matchedProjects.push(proj);
          yearMatchedSet.add(proj.year);
        }
      }

      hits =
        fieldHits.name +
        fieldHits.desc +
        fieldHits.tech +
        fieldHits.topics +
        fieldHits.projects;

      if (facets.requireProjectMatch && matchedProjects.length === 0) continue;

      // Hits constraint from DSL (e.g. hits>=5)
      if (parsed.hitsConstraint) {
        const hc = parsed.hitsConstraint;
        if (hc.rangeMax !== undefined) {
          if (hits < hc.val || hits > hc.rangeMax) continue;
        } else if (!compareNum(hits, hc.op, hc.val)) {
          continue;
        }
      }

      const matchedYears = [...yearMatchedSet].sort((a, b) => a - b);
      results.push({
        org,
        hits,
        matchedProjects,
        matchedYears: matchedYears.length > 0 ? matchedYears : effectiveYears,
        scopedProjectCount: scopedProjects.length,
        fieldHits,
      });
    } else {
      // No text query: check project-level matches if AST has any
      if (parsed.ast) {
        matchedProjects = scopedProjects.filter((p) =>
          projectMatchesQuery(p, parsed.positiveTerms, parsed.positiveRegexes, parsed.ast)
        );
      } else {
        matchedProjects = [];
      }

      if (facets.requireProjectMatch && scopedProjects.length === 0) continue;

      results.push({
        org,
        hits: scopedProjects.length,
        matchedProjects,
        matchedYears: effectiveYears,
        scopedProjectCount: scopedProjects.length,
        fieldHits,
      });
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Visual Rule Builder -> DSL Compiler
// ---------------------------------------------------------------------------

function quoteIfNeeded(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return "";
  if (/\s|[()"]/.test(trimmed) && !/^\/.*\/[a-z]*$/i.test(trimmed)) {
    return `"${trimmed.replace(/"/g, '\\"')}"`;
  }
  return trimmed;
}

export function ruleToDsl(rule: FilterRule): string {
  const v = rule.value.trim();
  if (!v) return "";

  if (rule.op === "regex") {
    const clean = v.startsWith("/") && v.lastIndexOf("/") > 0 ? v : `/${v}/i`;
    return rule.field === "any" ? clean : `${rule.field}:${clean}`;
  }

  const formattedVal = quoteIfNeeded(v);
  if (rule.field === "any" && rule.op === ":") return formattedVal;
  return `${rule.field}${rule.op}${formattedVal}`;
}

export function groupToDsl(group: FilterRuleGroup, isRoot = true): string {
  const parts: string[] = [];
  for (const item of group.items) {
    const expr = item.kind === "rule" ? ruleToDsl(item) : groupToDsl(item, false);
    if (expr) parts.push(expr);
  }
  if (parts.length === 0) return "";
  if (group.combinator === "NOT") {
    const inner = parts.length === 1 ? parts[0] : `(${parts.join(" OR ")})`;
    return `NOT ${inner}`;
  }
  const joined = parts.join(` ${group.combinator} `);
  return isRoot || parts.length === 1 ? joined : `(${joined})`;
}

// ---------------------------------------------------------------------------
// Highlighting helper (safe text segments — zero dangerouslySetInnerHTML)
// ---------------------------------------------------------------------------

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function buildHighlightRegex(terms: string[], regexes: RegExp[]): RegExp | null {
  const parts: string[] = [];
  for (const t of terms) {
    const trimmed = t.trim();
    if (trimmed.length >= 2 || /^[a-z0-9]$/i.test(trimmed)) {
      parts.push(escapeRegex(trimmed));
    }
  }
  for (const rx of regexes) {
    if (rx.source) parts.push(`(?:${rx.source})`);
  }
  if (parts.length === 0) return null;
  try {
    return new RegExp(`(${parts.join("|")})`, "gi");
  } catch {
    return null;
  }
}

export function splitHighlight(text: string, rx: RegExp | null): HighlightSegment[] {
  if (!text || !rx) return [{ text, match: false }];
  const localRx = new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : `${rx.flags}g`);
  const segments: HighlightSegment[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = localRx.exec(text)) !== null && guard < 200) {
    if (m[0].length === 0) {
      localRx.lastIndex++;
      continue;
    }
    if (m.index > lastIdx) {
      segments.push({ text: text.slice(lastIdx, m.index), match: false });
    }
    segments.push({ text: m[0], match: true });
    lastIdx = m.index + m[0].length;
    guard++;
  }
  if (lastIdx < text.length) {
    segments.push({ text: text.slice(lastIdx), match: false });
  }
  return segments.length ? segments : [{ text, match: false }];
}

// ---------------------------------------------------------------------------
// Default Facets & URL State Encoding
// ---------------------------------------------------------------------------

export function createDefaultFacets(minYear = 2016, maxYear = 2025): FacetFilters {
  void minYear;
  void maxYear;
  return {
    years: [],
    yearMode: "any",
    categories: [],
    tech: [],
    techMode: "any",
    topics: [],
    topicMode: "any",
    yearsCountRange: [1, 10],
    avgProjectsRange: [0, 80],
    minTotalProjects: 0,
    minStreak: 0,
    hasIdeas: false,
    hasGuide: false,
    hasBlog: false,
    hasEmail: false,
    hasIrc: false,
    bookmarkedOnly: false,
    requireProjectMatch: false,
  };
}
