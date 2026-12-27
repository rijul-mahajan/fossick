# Fossick

Fossick helps people find free, open-source software, and shows what can replace the paid products they use now.

*To fossick* is an Australian and New Zealand word for searching for gold in ground others have already walked over. It also starts with FOSS.

![Fossick](public/og.png)

## What it does

- **Search** 282 tools across 34 categories, with suggestions, typo tolerance and combinable filters.
- **Find alternatives** to 86 mainstream products, with feature-by-feature comparisons that include the gaps.
- **Discover** through lists that always say whether they come from numbers or from opinion.
- **Save** tools with notes and collections, and share a collection as a link. No account needed.
- **See the evidence**: each page shows the licence, cost, upkeep and date of the last check.

## What gets listed

A tool must have public source code, a licence approved by the [Open Source Initiative](https://opensource.org/licenses), and a core that is free to use without artificial limits. Well-known products that miss this bar are explained on the "Tools we turned away" page (`data/turned-away.json`).

## Run it

You need Node.js 22.13 or newer.

```bash
npm ci
```

```bash
npm start
```

Open <http://localhost:3000>. There is no build step and no API key. `npm run dev` restarts on changes.

## Deploy it

Any host that runs a Node server works: run `npm ci --omit=dev`, then `npm start`. Set `SITE_URL` to your public address, and see [`.env.example`](.env.example) for the other settings.

- Data is read when the server starts, so redeploy or restart after a refresh.
- "Most bookmarked" needs a persistent disk. Without one, set `BOOKMARKS_DB=` and the rest of the site works as normal.
- Hosting on serverless platforms, including Vercel, has not been tested.

## How it is built

| Part | Choice |
| --- | --- |
| Server | [Express 5](https://expressjs.com), with pages rendered on the server from small template functions |
| Search | [MiniSearch](https://github.com/lucaong/minisearch), in memory |
| Browser code | Plain JavaScript modules. Search, filters and pages also work with JavaScript turned off |
| Data | JSON files in `data/`, so every change is reviewable |
| Bookmark counts | SQLite, built into Node |

```text
data/tools/*.json        one file per tool
data/products.json       mainstream products and how alternatives compare
data/categories.json     categories
data/collections.json    curated collections
data/turned-away.json    popular tools that don't qualify, and why
data/metrics.json        generated: stars, licence, activity, releases, installs
data/history.json        generated: dated star counts, used for trends
src/                     catalogue, search and pages
public/                  styles, browser code, logos and previews
scripts/                 data refresh, link check, image download
```

## Keeping it accurate

A GitHub Actions workflow runs every day. It reads public data, records it, checks links, and then runs the tests. An archived project or missing repository makes the run fail, and licence differences appear in its summary.

| Signal | Source |
| --- | --- |
| Stars, licence, activity, archived status | GitHub, GitLab, Codeberg and other forges |
| Releases | ecosyste.ms, Flathub |
| Installs | Flathub, Homebrew |

If a source is unavailable, the last known value stays. "Trending this week" compares dated star counts, so it becomes more precise as history builds up. "Trending this month" compares Flathub installs, so it covers Linux desktop apps only.

To run the jobs yourself you need the [GitHub CLI](https://cli.github.com), signed in:

```bash
npm run refresh
```

```bash
npm run check-links
```

## Test it

```bash
npm test
```

The tests check every listing, crawl every page and internal link, and cover search, bookmarks and the suggestion form.

## Contribute

Suggestions and corrections are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Code and written content: [MIT](LICENSE). The bundled fonts, Bricolage Grotesque and Hanken Grotesk, use the SIL Open Font License (`public/fonts`). Logos, screenshots and product names belong to their owners and appear only to identify each project.
