# GSoC Explorer

Static **Next.js + shadcn/ui** explorer for Google Summer of Code organizations & projects (2016–present). Ready for zero-backend deployment on **GitHub Pages**.

**Live Website:** [https://viral-gajera.github.io/gsoc-explorer/](https://viral-gajera.github.io/gsoc-explorer/)

![GSoC Explorer UI](public/assets/image-1.png)

## Features

- **Advanced Search Query** — Boolean logic (`AND`, `OR`, `NOT`, `&&`, `||`, `!`, `-term`), arbitrary parentheses, exact phrases, wildcards (`*`, `?`), regex literals (`/next\.?js/i`), field-scoped operators (`tech:`, `topic:`, `category:`, `name:`, `desc:`, `project:`, `title:`, `student:`, `url:`), numeric ranges (`year:2021..2026`, `years_count>=5`, `avg_projects<=4`, `streak>=3`, `hits>=5`), and presence flags (`has:ideas`, `has:guide`, `has:blog`, `has:code_url`).
- **Visual Nested Rule Builder** — Build arbitrarily nested `ALL (AND)` / `ANY (OR)` / `NONE (NOT)` rule groups and compile directly into the query bar.
- **Multi-Facet Sidebar** — Years (`any` / `all` / `none`), categories with live counts, searchable technologies & topics (`any` / `all`), participation & avg-projects-per-year sliders, resource flags, and bookmarks.
- **3 Views + Detail Drawer** — Cards view (with per-year heatmap strips), sortable semantic table, flat matched-projects view, and slide-over org detail drawer with clickable year bar chart & highlighted project matches.
- **Shareable URLs, Saved Queries & Exports** — Copy URL to share any query; export matching results to JSON (compatible with `{ organization_name, keyword, keyword_appearance_count }`), Organizations CSV, or Projects CSV.

## Local Development

```bash
npm install
npm run dev
```

To refresh the bundled dataset from `api.gsocorganizations.dev` (the API doesn't send CORS headers, so data is normalized and bundled in `public/data/`):

```bash
npm run sync-data
```

Or preprocess a local JSON file:

```bash
node scripts/sync-data.mjs --from ../filter-script/organizations.json
```

## Deploy to GitHub Pages

1. Push this `gsoc-explorer/` directory as a GitHub repository with default branch `main`.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) automatically runs `npm run sync-data` to fetch the latest dataset from `api.gsocorganizations.dev` (falling back to the bundled `public/data/` snapshot if the API is unreachable), detects `base_path`, builds the static export into `./out`, and deploys it. It also runs on a weekly schedule (Mondays at 06:00 UTC).
