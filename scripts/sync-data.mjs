import fs from "node:fs";
import path from "node:path";

const API_URL = "https://api.gsocorganizations.dev/organizations.json";
const OUT_DIR = path.resolve(process.cwd(), "public/data");

const ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
};

function stripHtml(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp|mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo|#39|#x27);/g, (m) => ENTITY_MAP[m] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

function cleanStr(v) {
  return typeof v === "string" ? v.trim() : "";
}

function computeStreak(years) {
  if (!years.length) return 0;
  let streak = 1;
  for (let i = years.length - 1; i > 0; i--) {
    if (years[i] - years[i - 1] === 1) streak++;
    else break;
  }
  return streak;
}

function parseFromArg() {
  const idx = process.argv.indexOf("--from");
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

async function loadRawData() {
  const fromPath = parseFromArg();
  if (fromPath) {
    const resolved = path.resolve(process.cwd(), fromPath);
    console.log(`Reading local dataset from ${resolved}...`);
    return JSON.parse(fs.readFileSync(resolved, "utf8"));
  }
  console.log(`Fetching dataset from ${API_URL}...`);
  const res = await fetch(API_URL, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${API_URL}`);
  return await res.json();
}

function normalize(rawOrgs) {
  const yearSet = new Set();
  const categoryCounts = new Map();
  const techCounts = new Map();
  const topicCounts = new Map();
  let totalProjectsAll = 0;

  const orgs = rawOrgs.map((org) => {
    const yearsObj = {};
    const yearsList = [];
    let totalProjects = 0;

    for (const [yearKey, yv] of Object.entries(org.years ?? {})) {
      const yr = Number(yearKey);
      if (!Number.isFinite(yr)) continue;
      const projects = (yv?.projects ?? []).map((p) => {
        const cleanDesc = stripHtml(p.description);
        const cleanShort = stripHtml(p.short_description);
        const entry = {
          t: cleanStr(p.title),
          s: cleanStr(p.student_name),
        };
        if (cleanShort) entry.sd = cleanShort;
        if (cleanDesc && cleanDesc !== cleanShort) entry.d = cleanDesc;
        const codeUrl = cleanStr(p.code_url);
        const projectUrl = cleanStr(p.project_url);
        if (codeUrl) entry.cu = codeUrl;
        if (projectUrl) entry.pu = projectUrl;
        return entry;
      });

      yearsList.push(yr);
      yearSet.add(yr);
      const numProjects = projects.length || Number(yv?.num_projects) || 0;
      totalProjects += numProjects;
      totalProjectsAll += projects.length;

      yearsObj[yearKey] = {
        pu: cleanStr(yv?.projects_url) || undefined,
        n: numProjects,
        p: projects,
      };
    }

    yearsList.sort((a, b) => a - b);
    const category = cleanStr(org.category) || "Other";
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);

    const technologies = [...new Set((org.technologies ?? []).map(cleanStr).filter(Boolean))];
    for (const t of technologies) {
      const key = t.toLowerCase();
      techCounts.set(key, { label: techCounts.get(key)?.label ?? t, count: (techCounts.get(key)?.count ?? 0) + 1 });
    }

    const topics = [...new Set((org.topics ?? []).map(cleanStr).filter(Boolean))];
    for (const t of topics) {
      const key = t.toLowerCase();
      topicCounts.set(key, { label: topicCounts.get(key)?.label ?? t, count: (topicCounts.get(key)?.count ?? 0) + 1 });
    }

    const out = {
      name: cleanStr(org.name),
      url: cleanStr(org.url),
      img: cleanStr(org.image_url) || undefined,
      bg: cleanStr(org.image_background_color) || undefined,
      desc: stripHtml(org.description),
      cat: category,
      topics,
      tech: technologies,
      years: yearsObj,
      stats: {
        yl: yearsList,
        yc: yearsList.length,
        tp: totalProjects,
        ap: yearsList.length ? Math.round((totalProjects / yearsList.length) * 10) / 10 : 0,
        fy: yearsList[0] ?? 0,
        ly: yearsList[yearsList.length - 1] ?? 0,
        sk: computeStreak(yearsList),
      },
    };

    if (cleanStr(org.irc_channel)) out.irc = cleanStr(org.irc_channel);
    if (cleanStr(org.contact_email)) out.email = cleanStr(org.contact_email);
    if (cleanStr(org.mailing_list)) out.ml = cleanStr(org.mailing_list);
    if (cleanStr(org.ideas_url)) out.ideas = cleanStr(org.ideas_url);
    if (cleanStr(org.guide_url)) out.guide = cleanStr(org.guide_url);
    if (cleanStr(org.twitter_url)) out.tw = cleanStr(org.twitter_url);
    if (cleanStr(org.blog_url)) out.blog = cleanStr(org.blog_url);

    return out;
  });

  orgs.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  const meta = {
    updatedAt: new Date().toISOString(),
    totalOrgs: orgs.length,
    totalProjects: totalProjectsAll,
    years: [...yearSet].sort((a, b) => a - b),
    categories: [...categoryCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count })),
    technologies: [...techCounts.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 150)
      .map((x) => ({ name: x.label, count: x.count })),
    topics: [...topicCounts.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 150)
      .map((x) => ({ name: x.label, count: x.count })),
  };

  return { orgs, meta };
}

async function main() {
  const raw = await loadRawData();
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("Dataset payload is empty or invalid; aborting sync.");
  }
  const { orgs, meta } = normalize(raw);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const orgsPath = path.join(OUT_DIR, "organizations.json");
  const metaPath = path.join(OUT_DIR, "meta.json");
  fs.writeFileSync(orgsPath, JSON.stringify(orgs));
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  const mb = (fs.statSync(orgsPath).size / 1024 / 1024).toFixed(2);
  console.log(`Saved ${orgs.length} orgs (${meta.totalProjects} projects) -> ${orgsPath} (${mb} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
