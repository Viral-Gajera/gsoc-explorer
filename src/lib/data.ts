import type {
  DatasetMeta,
  IndexedOrg,
  IndexedProject,
  NormalizedOrg,
  OrgMatchResult,
} from "./types";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

let cachedPromise: Promise<{ orgs: IndexedOrg[]; meta: DatasetMeta }> | null = null;

function indexOrg(raw: NormalizedOrg): IndexedOrg {
  const projectsByYear = new Map<number, IndexedProject[]>();
  const allProjects: IndexedProject[] = [];
  let hasCodeUrl = false;

  for (const [yearKey, yData] of Object.entries(raw.years)) {
    const yr = Number(yearKey);
    const list: IndexedProject[] = [];
    for (const p of yData.p) {
      if (p.cu) hasCodeUrl = true;
      const titleL = p.t.toLowerCase();
      const studentL = p.s.toLowerCase();
      const descL = `${p.sd ?? ""} ${p.d ?? ""}`.toLowerCase().trim();
      const urlL = `${p.cu ?? ""} ${p.pu ?? ""}`.toLowerCase().trim();
      const indexed: IndexedProject = {
        raw: p,
        year: yr,
        orgName: raw.name,
        orgCat: raw.cat,
        titleL,
        studentL,
        descL,
        urlL,
        allL: `${titleL} ${studentL} ${descL} ${urlL}`,
      };
      list.push(indexed);
      allProjects.push(indexed);
    }
    projectsByYear.set(yr, list);
  }

  const nameL = raw.name.toLowerCase();
  const descL = raw.desc.toLowerCase();
  const catL = raw.cat.toLowerCase();
  const techL = raw.tech.map((t) => t.toLowerCase());
  const topicsL = raw.topics.map((t) => t.toLowerCase());
  const techJoinedL = techL.join(" ");
  const topicsJoinedL = topicsL.join(" ");
  const urlL = `${raw.url} ${raw.blog ?? ""} ${raw.ideas ?? ""} ${raw.guide ?? ""} ${raw.ml ?? ""} ${raw.tw ?? ""}`.toLowerCase();
  const emailL = (raw.email ?? "").toLowerCase();
  const metaAllL = `${nameL} ${descL} ${catL} ${techJoinedL} ${topicsJoinedL} ${urlL} ${emailL}`;

  return {
    raw,
    nameL,
    descL,
    catL,
    techL,
    techJoinedL,
    topicsL,
    topicsJoinedL,
    urlL,
    emailL,
    metaAllL,
    yearSet: new Set(raw.stats.yl),
    projectsByYear,
    allProjects,
    hasCodeUrl,
    allTextL: metaAllL,
  };
}

export function loadDataset(): Promise<{ orgs: IndexedOrg[]; meta: DatasetMeta }> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    const [orgsRes, metaRes] = await Promise.all([
      fetch(`${BASE_PATH}/data/organizations.json`),
      fetch(`${BASE_PATH}/data/meta.json`),
    ]);
    if (!orgsRes.ok) throw new Error(`Failed to load organizations (${orgsRes.status})`);
    if (!metaRes.ok) throw new Error(`Failed to load metadata (${metaRes.status})`);

    const [rawOrgs, meta] = (await Promise.all([
      orgsRes.json(),
      metaRes.json(),
    ])) as [NormalizedOrg[], DatasetMeta];

    return {
      orgs: rawOrgs.map(indexOrg),
      meta,
    };
  })();

  return cachedPromise;
}

// ---------------------------------------------------------------------------
// Export Helpers (JSON / Classic filter-script JSON / CSV)
// ---------------------------------------------------------------------------

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvCell(v: string | number | undefined): string {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportCompactJson(results: OrgMatchResult[], query: string) {
  const payload = results.map((r) => ({
    organization_name: r.org.raw.name,
    keyword: query || "(all)",
    keyword_appearance_count: r.hits,
    category: r.org.raw.cat,
    years_participated: r.org.raw.stats.yl,
    matched_years: r.matchedYears,
    matched_projects_count: r.matchedProjects.length,
    total_projects: r.org.raw.stats.tp,
    avg_projects_per_year: r.org.raw.stats.ap,
    technologies: r.org.raw.tech,
    topics: r.org.raw.topics,
    url: r.org.raw.url,
    ideas_url: r.org.raw.ideas ?? "",
  }));
  const slug = (query || "gsoc-orgs").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40) || "gsoc";
  triggerDownload(`${slug}.json`, JSON.stringify(payload, null, 2), "application/json");
}

export function exportOrgsCsv(results: OrgMatchResult[]) {
  const header = [
    "Organization",
    "Category",
    "Match Hits",
    "Years Count",
    "Years",
    "Total Projects",
    "Avg Projects/Yr",
    "Matched Projects",
    "First Year",
    "Last Year",
    "Streak",
    "Technologies",
    "Topics",
    "Website",
    "Ideas URL",
  ];
  const rows = results.map((r) => {
    const o = r.org.raw;
    return [
      o.name,
      o.cat,
      r.hits,
      o.stats.yc,
      o.stats.yl.join(" "),
      o.stats.tp,
      o.stats.ap,
      r.matchedProjects.length,
      o.stats.fy,
      o.stats.ly,
      o.stats.sk,
      o.tech.join(", "),
      o.topics.join(", "),
      o.url,
      o.ideas ?? "",
    ]
      .map(csvCell)
      .join(",");
  });
  triggerDownload("gsoc-organizations.csv", [header.join(","), ...rows].join("\n"), "text/csv;charset=utf-8");
}

export function exportProjectsCsv(results: OrgMatchResult[]) {
  const header = ["Organization", "Category", "Year", "Title", "Student", "Short Description", "Code URL", "Project URL"];
  const rows: string[] = [];
  for (const r of results) {
    const list = r.matchedProjects.length > 0 ? r.matchedProjects : r.org.allProjects;
    for (const p of list) {
      rows.push(
        [
          p.orgName,
          p.orgCat,
          p.year,
          p.raw.t,
          p.raw.s,
          p.raw.sd ?? p.raw.d ?? "",
          p.raw.cu ?? "",
          p.raw.pu ?? "",
        ]
          .map(csvCell)
          .join(",")
      );
    }
  }
  triggerDownload("gsoc-projects.csv", [header.join(","), ...rows].join("\n"), "text/csv;charset=utf-8");
}
