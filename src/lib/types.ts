export interface NormalizedProject {
  t: string; // title
  s: string; // student_name
  sd?: string; // short_description (plain text)
  d?: string; // description (plain text, omitted if equal to sd)
  cu?: string; // code_url
  pu?: string; // project_url
}

export interface NormalizedYearData {
  pu?: string; // projects_url
  n: number; // num_projects
  p: NormalizedProject[];
}

export interface OrgStats {
  yl: number[]; // sorted years participated
  yc: number; // years count
  tp: number; // total projects
  ap: number; // avg projects per year
  fy: number; // first year
  ly: number; // last year
  sk: number; // consecutive streak ending at ly
}

export interface NormalizedOrg {
  name: string;
  url: string;
  img?: string;
  bg?: string;
  desc: string;
  cat: string;
  topics: string[];
  tech: string[];
  years: Record<string, NormalizedYearData>;
  stats: OrgStats;
  irc?: string;
  email?: string;
  ml?: string;
  ideas?: string;
  guide?: string;
  tw?: string;
  blog?: string;
}

export interface DatasetMeta {
  updatedAt: string;
  totalOrgs: number;
  totalProjects: number;
  years: number[];
  categories: { name: string; count: number }[];
  technologies: { name: string; count: number }[];
  topics: { name: string; count: number }[];
}

export interface IndexedProject {
  raw: NormalizedProject;
  year: number;
  orgName: string;
  orgCat: string;
  titleL: string;
  studentL: string;
  descL: string;
  urlL: string;
  allL: string;
}

export interface IndexedOrg {
  raw: NormalizedOrg;
  nameL: string;
  descL: string;
  catL: string;
  techL: string[];
  techJoinedL: string;
  topicsL: string[];
  topicsJoinedL: string;
  urlL: string;
  emailL: string;
  metaAllL: string;
  yearSet: Set<number>;
  projectsByYear: Map<number, IndexedProject[]>;
  allProjects: IndexedProject[];
  hasCodeUrl: boolean;
  allTextL: string;
}

export type YearMatchMode = "any" | "all" | "none";
export type TagMatchMode = "any" | "all";
export type SortField =
  | "hits"
  | "name"
  | "yearsCount"
  | "totalProjects"
  | "avgProjects"
  | "lastYear"
  | "streak"
  | "matchedProjects";
export type SortDir = "asc" | "desc";
export type ViewMode = "cards" | "table" | "projects";

export type RuleCombinator = "AND" | "OR" | "NOT";
export type RuleField =
  | "any"
  | "name"
  | "desc"
  | "category"
  | "tech"
  | "topic"
  | "project"
  | "title"
  | "student"
  | "year"
  | "years_count"
  | "projects"
  | "avg_projects"
  | "first_year"
  | "last_year"
  | "streak"
  | "has";

export type RuleOperator =
  | ":"
  | "="
  | "!="
  | ">"
  | ">="
  | "<"
  | "<="
  | "regex";

export interface FilterRule {
  kind: "rule";
  id: string;
  field: RuleField;
  op: RuleOperator;
  value: string;
}

export interface FilterRuleGroup {
  kind: "group";
  id: string;
  combinator: RuleCombinator;
  items: (FilterRule | FilterRuleGroup)[];
}

export interface FacetFilters {
  years: number[];
  yearMode: YearMatchMode;
  categories: string[];
  tech: string[];
  techMode: TagMatchMode;
  topics: string[];
  topicMode: TagMatchMode;
  yearsCountRange: [number, number];
  avgProjectsRange: [number, number];
  minTotalProjects: number;
  minStreak: number;
  hasIdeas: boolean;
  hasGuide: boolean;
  hasBlog: boolean;
  hasEmail: boolean;
  hasIrc: boolean;
  bookmarkedOnly: boolean;
  requireProjectMatch: boolean;
}

export interface OrgMatchResult {
  org: IndexedOrg;
  hits: number;
  matchedProjects: IndexedProject[];
  matchedYears: number[];
  scopedProjectCount: number;
  fieldHits: {
    name: number;
    desc: number;
    tech: number;
    topics: number;
    projects: number;
  };
}

export interface SavedQuery {
  id: string;
  name: string;
  query: string;
  facets?: Partial<FacetFilters>;
  createdAt: string;
}

export interface QueryPreset {
  id: string;
  label: string;
  description: string;
  query: string;
  badge: string;
  facets?: Partial<FacetFilters>;
}
