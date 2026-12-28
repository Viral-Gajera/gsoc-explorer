import type { QueryPreset, RuleField } from "./types";

export const QUERY_PRESETS: QueryPreset[] = [
  {
    id: "mern-modern",
    label: "MERN / Full-Stack JS",
    description: "React, Node, MongoDB or Next.js orgs active in 2023–2025",
    badge: "Stack",
    query: '(tech:react OR tech:node* OR tech:mongodb OR /next\\.?js|mern/i) AND last_year>=2023',
  },
  {
    id: "ai-ml-python",
    label: "AI / ML + Python",
    description: "Python orgs working on ML, PyTorch, TensorFlow, or LLMs",
    badge: "AI",
    query: 'tech:python AND (topic:/machine|deep|ai|nlp|llm/i OR /pytorch|tensorflow/i) AND year:2024..2025',
  },
  {
    id: "low-comp-gems",
    label: "Low-Competition Gems",
    description: "Consistent orgs (4+ yrs) with fewer than 5 avg projects/yr",
    badge: "Strategy",
    query: "years_count>=4 AND avg_projects<=5 AND last_year>=2024",
  },
  {
    id: "veterans",
    label: "10-Year Veterans",
    description: "Organizations that appeared in every single GSoC from 2016–2025",
    badge: "History",
    query: "years_count=10 AND streak=10",
  },
  {
    id: "cloud-devops",
    label: "Cloud, Docker & K8s",
    description: "Infrastructure/cloud orgs mentioning Docker, Kubernetes, or Azure",
    badge: "Cloud",
    query: '(docker OR kubernetes OR k8s OR azure) AND (tech:go OR tech:python OR tech:java)',
  },
  {
    id: "web-ts-no-cpp",
    label: "Web + TS (No C++)",
    description: "Web/TypeScript orgs while excluding C++ and C tags",
    badge: "Boolean",
    query: "(tech=typescript OR tech=javascript) NOT tech=c++ NOT tech=c AND last_year>=2024",
  },
  {
    id: "rust-security",
    label: "Rust & Security",
    description: "Security or systems orgs adopting Rust in recent editions",
    badge: "Systems",
    query: 'tech:rust AND (category:security OR topic:security OR crypto* OR kernel) AND year>=2023',
  },
  {
    id: "newcomers",
    label: "Recent Newcomers",
    description: "Organizations that first joined GSoC in 2024 or 2025",
    badge: "New",
    query: "first_year>=2024 AND has:ideas",
  },
  {
    id: "django-flask-spring",
    label: "Django / Flask / Spring",
    description: "Backend web frameworks in Python or Java with active guides",
    badge: "Backend",
    query: '(django OR flask OR "spring boot" OR spring) AND year>=2022',
  },
  {
    id: "regex-titles",
    label: "Regex: Dashboard/UI",
    description: "Orgs with 2+ project hits matching dashboard, editor, or UI",
    badge: "Regex",
    query: "title:/\\b(dashboard|editor|canvas|ide|ui)\\b/i AND year:2024..2025",
  },
];

export const SYNTAX_REFERENCE: { group: string; examples: { syntax: string; desc: string }[] }[] = [
  {
    group: "Boolean & Grouping",
    examples: [
      { syntax: "react python", desc: "Implicit AND between terms" },
      { syntax: "react OR vue", desc: "Either term matches (also ||)" },
      { syntax: "NOT c++  /  -java", desc: "Exclude matching orgs (also !)" },
      { syntax: "(react OR vue) AND NOT angular", desc: "Nested parentheses grouping" },
    ],
  },
  {
    group: "Text, Phrases, Wildcards & Regex",
    examples: [
      { syntax: '"machine learning"', desc: "Exact phrase match" },
      { syntax: "type*  /  py*", desc: "Wildcard (* any chars, ? one char)" },
      { syntax: "/next\\.?js|nuxt/i", desc: "Regex literal with optional flags" },
      { syntax: "tech:/^go$/", desc: "Exact regex match inside a field" },
    ],
  },
  {
    group: "Text & Tag Fields",
    examples: [
      { syntax: "name:mozilla", desc: "Organization name" },
      { syntax: "desc:healthcare", desc: "Organization description" },
      { syntax: "category:security", desc: "Category filter" },
      { syntax: "tech:typescript", desc: "Technology / stack tag" },
      { syntax: "topic:robotics", desc: "Topic tag" },
      { syntax: "project:graphql", desc: "Any project title/desc/student" },
      { syntax: "title:compiler", desc: "Project title only" },
      { syntax: "student:alex", desc: "Contributor name" },
      { syntax: "url:github.com", desc: "Organization or repo URL" },
    ],
  },
  {
    group: "Numeric, Ranges & Presence",
    examples: [
      { syntax: "year:2024  /  year>=2022", desc: "Participated in year(s)" },
      { syntax: "year:2021..2025", desc: "Participated in inclusive range" },
      { syntax: "years_count>=5", desc: "Total GSoC editions appeared" },
      { syntax: "projects>=20", desc: "Total projects count" },
      { syntax: "avg_projects<=4", desc: "Avg projects/yr (competition proxy)" },
      { syntax: "first_year>=2023", desc: "First GSoC year" },
      { syntax: "last_year=2025", desc: "Most recent GSoC year" },
      { syntax: "streak>=3", desc: "Consecutive active years" },
      { syntax: "hits>=5", desc: "Keyword hit count threshold" },
      { syntax: "has:ideas  /  has:guide", desc: "Also: blog, irc, twitter, email, code_url" },
    ],
  },
];

export const RULE_FIELD_OPTIONS: {
  value: RuleField;
  label: string;
  type: "text" | "number" | "flag";
}[] = [
  { value: "any", label: "Any field", type: "text" },
  { value: "name", label: "Organization name", type: "text" },
  { value: "desc", label: "Description", type: "text" },
  { value: "category", label: "Category", type: "text" },
  { value: "tech", label: "Technology", type: "text" },
  { value: "topic", label: "Topic", type: "text" },
  { value: "project", label: "Project (any text)", type: "text" },
  { value: "title", label: "Project title", type: "text" },
  { value: "student", label: "Student name", type: "text" },
  { value: "year", label: "Year participated", type: "number" },
  { value: "years_count", label: "Years count", type: "number" },
  { value: "projects", label: "Total projects", type: "number" },
  { value: "avg_projects", label: "Avg projects / yr", type: "number" },
  { value: "first_year", label: "First year", type: "number" },
  { value: "last_year", label: "Last year", type: "number" },
  { value: "streak", label: "Active streak", type: "number" },
  { value: "has", label: "Has resource", type: "flag" },
];
