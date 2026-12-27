import { LICENSES } from './licenses.js'
import { readData, readTools } from './load.js'

export const PLATFORMS = {
  windows: 'Windows', macos: 'macOS', linux: 'Linux', web: 'Web', android: 'Android', ios: 'iPhone and iPad',
  cli: 'Command line', docker: 'Server or Docker'
}
export const SETUP = { simple: 'Easy to start', moderate: 'Some learning', technical: 'Technical setup' }
export const COLLABORATION = { none: 'Made for one person', files: 'Sharing, but not live editing', live: 'Several people at once' }

const DAY = 864e5
const daysSince = date => date ? Math.floor((Date.now() - Date.parse(date)) / DAY) : Infinity

export const categories = readData('categories.json')
export const categoryBySlug = new Map(categories.map(c => [c.slug, c]))

const metrics = readData('metrics.json', {})
const history = readData('history.json', {})
const media = readData('media.json', {})
const links = readData('links.json', { broken: {} })

// Stars gained between the newest snapshot and the one closest to a week before it.
function starTrend(points = []) {
  if (points.length < 2) return null
  const [lastDate, last] = points.at(-1)
  const age = ([d]) => (Date.parse(lastDate) - Date.parse(d)) / DAY
  const base = points.slice(0, -1).filter(p => age(p) <= 14).sort((a, b) => Math.abs(age(a) - 7) - Math.abs(age(b) - 7))[0]
  if (!base) return null
  return { gained: last - base[1], since: base[0], perDay: (last - base[1]) / age(base) }
}

function status(m) {
  if (m.missing) return 'missing'
  if (m.archived) return 'archived'
  if (!m.pushedAt) return 'unchecked'
  const days = daysSince(m.pushedAt)
  return days <= 90 ? 'active' : days <= 365 ? 'steady' : 'quiet'
}

export const tools = readTools().map(t => {
  const m = metrics[t.slug] ?? {}
  const installs = (m.flathub?.last30 ?? 0) + (m.brew?.last30 ?? 0)
  // Our release source lags for a few projects. Say nothing instead of showing an old version as the latest.
  const staleRelease = daysSince(m.release?.date) > 365 && daysSince(m.pushedAt) < 90
  return {
    ...t, ...m,
    // Only offer an install command for a store that had the package at the last check.
    flathubId: m.flathub && t.flathub, brewId: m.brew && t.brew, release: staleRelease ? null : m.release, status: status(m),
    installs,
    // Flathub only. Homebrew's totals swing for every package at once, which would look like a trend.
    installGrowth: m.flathub?.last30 >= 500 && m.flathub.monthlyBefore >= 300 ? m.flathub.last30 / m.flathub.monthlyBefore - 1 : null,
    trend: starTrend(history[t.slug]), logo: media[t.slug]?.logo ?? false, shots: media[t.slug]?.shots ?? [],
    brokenLinks: links.broken[t.slug] ?? [], licenseName: LICENSES[t.license]?.[0], licenseKind: LICENSES[t.license]?.[1], replaces: []
  }
})
export const toolBySlug = new Map(tools.map(t => [t.slug, t]))

export const products = readData('products.json').map(p => ({
  ...p, alternatives: p.alternatives.map(a => ({ ...a, tool: toolBySlug.get(a.tool) }))
}))
export const productBySlug = new Map(products.map(p => [p.slug, p]))
for (const p of products) for (const a of p.alternatives) a.tool.replaces.push({ product: p, fit: a.fit })

const top = (list, value) => list.filter(t => value(t) > 0).sort((a, b) => value(b) - value(a))
export const byStars = list => [...list].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
const createdWithin = days => tools.filter(t => daysSince(t.createdAt) <= days && t.stars)

const n = x => x.toLocaleString('en-GB')
const shortDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const longDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const stars = t => t.stars ? `${n(t.stars)} GitHub stars` : ''

export const lists = [
  { slug: 'most-popular', name: 'Most popular', kind: 'measured', blurb: 'The most-starred projects in the directory.',
    signal: 'Ranked by GitHub stars. Projects hosted elsewhere, or that use GitHub only as a mirror, rank lower than their real reach.',
    items: byStars(tools.filter(t => t.stars)).slice(0, 50), why: stars },
  { slug: 'trending-this-week', name: 'Trending this week', kind: 'measured', blurb: 'Projects picking up GitHub stars fastest right now.',
    signal: 'Ranked by GitHub stars gained per day between our two most recent readings, about a week apart. The starting date is shown beside each tool. A tool new to the directory may have a shorter window at first.',
    items: top(tools, t => t.trend?.perDay ?? 0).slice(0, 30), why: t => `+${n(t.trend.gained)} stars since ${shortDate(t.trend.since)}` },
  { slug: 'trending-this-month', name: 'Trending this month', kind: 'measured', blurb: 'Apps more people installed in the last 30 days than in a normal month.',
    signal: 'Compares Flathub installs in the last 30 days with the monthly average for the 60 days before. Covers Linux desktop apps with at least 500 recent installs. Other ways of installing are not counted.',
    items: top(tools, t => t.installGrowth ?? 0).slice(0, 30), why: t => `Flathub installs up ${Math.round(t.installGrowth * 100)}%, to ${n(t.flathub.last30)}` },
  { slug: 'community-favourites', name: 'Community favourites', kind: 'measured', blurb: 'The apps people actually installed most in the last 30 days.',
    signal: 'Flathub and Homebrew installs over 30 days. That covers Linux and Mac users of those two stores, not everyone.',
    items: top(tools, t => t.installs).slice(0, 50), why: t => `${n(t.installs)} installs in 30 days` },
  { slug: 'rising-stars', name: 'Rising stars', kind: 'measured', blurb: 'Young projects with an unusually fast start.',
    signal: 'Projects under three years old, ranked by GitHub stars per day since they were created.',
    items: top(createdWithin(1095), t => t.stars / Math.max(30, daysSince(t.createdAt))).slice(0, 24), why: t => `${stars(t)}, started ${longDate(t.createdAt)}` },
  { slug: 'best-new-projects', name: 'Best new projects', kind: 'measured', blurb: 'Open-source projects started in the last two years.',
    signal: 'Repositories created within two years, most-starred first. Some continue older projects under a new name.',
    items: byStars(createdWithin(730)).slice(0, 24), why: t => `Started ${longDate(t.createdAt)}` },
  { slug: 'recently-updated', name: 'Recently updated', kind: 'measured', blurb: 'Fresh releases from the projects we follow.',
    signal: 'Ordered by the date of the latest stable release we could find.',
    items: tools.filter(t => t.release).sort((a, b) => b.release.date.localeCompare(a.release.date)).slice(0, 50), why: t => `${t.release.tag}, ${longDate(t.release.date)}` },
  { slug: 'recently-added', name: 'Recently added', kind: 'measured', blurb: 'The newest arrivals in the directory.',
    signal: 'Ordered by the date each tool passed our checks and joined the directory.',
    items: byStars(tools).sort((a, b) => b.added.localeCompare(a.added)).slice(0, 50), why: t => `Added ${longDate(t.added)}` },
  { slug: 'self-hosted', name: 'Popular self-hosted tools', kind: 'measured', blurb: 'The best-loved software to run on your own server.',
    signal: 'Tools you can host yourself, ranked by GitHub stars.',
    items: byStars(tools.filter(t => t.selfHosted && t.platforms.includes('docker') && t.stars)).slice(0, 50), why: stars },
  { slug: 'editors-picks', name: "Editor's picks", kind: 'editorial', blurb: 'What we would suggest to a friend.',
    signal: 'Our opinion, not a measurement. Chosen for quality, usefulness and staying power.',
    items: byStars(tools.filter(t => t.pick)), why: () => "Editor's pick" },
  { slug: 'hidden-gems', name: 'Hidden gems', kind: 'editorial', blurb: 'Excellent tools that deserve to be better known.',
    signal: 'Our opinion, not a measurement. Mostly smaller projects that do one job very well.',
    items: tools.filter(t => t.gem).sort((a, b) => (a.stars ?? 0) - (b.stars ?? 0)), why: t => stars(t) || 'Hidden gem' }
]
export const listBySlug = new Map(lists.map(l => [l.slug, l]))
const trending = new Set(listBySlug.get('trending-this-week').items.map(t => t.slug))
for (const t of tools) t.trending = trending.has(t.slug)

export const collections = readData('collections.json').map(c => ({
  ...c, tools: c.tools?.map(s => toolBySlug.get(s)), products: c.maker && products.filter(p => p.maker === c.maker)
}))
export const collectionBySlug = new Map(collections.map(c => [c.slug, c]))
export const turnedAway = readData('turned-away.json').map(x => ({ ...x, instead: x.instead.map(s => toolBySlug.get(s)) }))
export const checkedAt = tools.map(t => t.checkedAt ?? '').sort().at(-1)

export const inCategory = slug => tools.filter(t => t.categories.includes(slug))

// Similar tools: shared tags count most, then rivals for the same product, then shared categories.
export function similar(tool, limit = 6) {
  const rivals = new Set(tool.replaces.flatMap(r => r.product.alternatives.map(a => a.tool.slug)))
  return tools.filter(t => t !== tool)
    .map(t => ({ t, score: t.tags.filter(x => tool.tags.includes(x)).length * 3 + (rivals.has(t.slug) ? 4 : 0)
      + t.categories.filter(c => tool.categories.includes(c)).length + (t.categories[0] === tool.categories[0] ? 1 : 0) }))
    .filter(x => x.score >= 4).sort((a, b) => b.score - a.score || (b.t.stars ?? 0) - (a.t.stars ?? 0))
    .slice(0, limit).map(x => x.t)
}
