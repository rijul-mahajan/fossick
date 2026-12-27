import MiniSearch from 'minisearch'
import { byStars, categories, categoryBySlug, PLATFORMS, products, SETUP, tools, toolBySlug } from './catalog.js'

// Words people use, mapped to the words our listings use. This lets "make beats" find a music studio
// without a language model or a paid search service.
const SYNONYMS = {
  picture: 'photo image', pictures: 'photo image', photos: 'photo', pic: 'photo image', movie: 'video film', movies: 'video film', film: 'video', films: 'video',
  song: 'music audio', songs: 'music audio', beats: 'daw music', slides: 'presentations', slideshow: 'presentations', powerpoint: 'presentations', ppt: 'presentations',
  sheet: 'spreadsheet', sheets: 'spreadsheet', xls: 'spreadsheet', xlsx: 'spreadsheet', docx: 'documents', doc: 'documents',
  money: 'budgeting finance', budget: 'budgeting finance', bookkeeping: 'accounting', taxes: 'accounting', invoice: 'invoicing', invoices: 'invoicing',
  todo: 'to-do tasks', task: 'to-do tasks', reminder: 'reminders', planner: 'to-do calendar', diary: 'journal', journaling: 'journal',
  password: 'passwords', login: 'passwords authentication', mfa: '2fa', otp: '2fa', authenticator: '2fa', adblock: 'ad blocker', ads: 'ad blocker',
  meeting: 'video conferencing meetings', call: 'calls', calls: 'conferencing', messenger: 'messaging', texting: 'messaging', chatbot: 'chat llm',
  transcribe: 'transcription', transcript: 'transcription', dictate: 'dictation', subtitle: 'subtitles', voiceover: 'text to speech', tts: 'text to speech', stt: 'speech to text',
  signature: 'e-signature', sign: 'e-signature', contract: 'e-signature', contracts: 'e-signature', blog: 'blog cms', shop: 'online shop', store: 'online shop', website: 'website cms',
  drawing: 'drawing illustration', sketching: 'sketch drawing', logo: 'vector', cartoon: 'animation comics', cad: 'cad', blueprint: 'cad', unzip: 'archive', zip: 'archive',
  backup: 'backup', backups: 'backup', cloud: 'cloud storage', nas: 'cloud storage file sync', blind: 'screen reader', dyslexia: 'accessibility', adhd: 'neurodiversity focus',
  gis: 'maps gis', survey: 'surveys', poll: 'surveys', newsletter: 'newsletter', ebook: 'ebooks', epub: 'ebooks', stars: 'astronomy', weather: 'weather', screenshot: 'screenshot', mirror: 'screen mirroring',
  selfhosted: 'server', homelab: 'server', wiki: 'wiki', erd: 'diagram', flowcharts: 'flowchart', whiteboarding: 'whiteboard', math: 'maths', maths: 'maths', color: 'colour', os: 'operating system'
}
const STOP = new Set('a an and or the to for of in on with my me i is it that this what which best free open source opensource foss oss alternative alternatives app apps application software tool tools program like instead replace replacement vs something'.split(' '))
const fold = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const index = new MiniSearch({
  idField: 'slug', fields: ['name', 'replaces', 'tags', 'tagline', 'categories', 'features', 'overview'],
  extractField: (t, f) => f === 'replaces' ? t.replaces.map(r => r.product.name).join(' ')
    : f === 'categories' ? t.categories.map(c => categoryBySlug.get(c).name).join(' ')
      : Array.isArray(t[f]) ? t[f].join(' ') : t[f],
  processTerm: term => { const w = fold(term); return STOP.has(w) ? null : w }
})
index.addAll(tools)

const productIndex = new MiniSearch({ idField: 'slug', fields: ['name', 'purpose'], storeFields: ['name'], processTerm: fold })
productIndex.addAll(products)

const OPTIONS = {
  boost: { name: 8, replaces: 5, tags: 5, tagline: 3, categories: 2, features: 1.5, overview: 1 },
  prefix: term => term.length > 1, fuzzy: term => term.length > 7 ? 0.25 : term.length > 3 ? 0.2 : 0, maxFuzzy: 2,
  weights: { fuzzy: 0.3, prefix: 0.6 },
  // Popularity breaks near-ties. It never lifts a poor match over a good one.
  boostDocument: id => 1 + Math.log10((toolBySlug.get(id).stars ?? 100) + 10) / 12
}

const SYNONYM_BOOST = Object.fromEntries(Object.entries(OPTIONS.boost).map(([f, b]) => [f, b * 0.5]))

const words = q => fold(q).split(/[^\p{L}\p{N}+#-]+/u).filter(w => w && !STOP.has(w))

/** Best matches first. Tries to match every word, then falls back to any word. */
export function searchTools(q) {
  const terms = words(q)
  if (!terms.length) return fold(q).match(/\p{L}/u) ? byStars(tools) : [] // "free open source apps" means everything here
  // Each word may be satisfied by itself or, less strongly, by one of its synonyms.
  const query = combineWith => index.search({
    combineWith, queries: terms.map(w => ({ combineWith: 'OR', queries: [w,
      ...(SYNONYMS[w] ? [{ queries: [SYNONYMS[w]], combineWith: 'OR', fuzzy: 0, prefix: false, boost: SYNONYM_BOOST }] : [])] }))
  }, OPTIONS)
  // Naming a product means "what replaces it?", so our curated answers lead, in order.
  const curated = namedProduct(q)?.alternatives.map(a => ({ id: a.tool.slug })) ?? []
  const all = [...curated, ...query('AND').filter(h => !curated.some(c => c.id === h.id))]
  const seen = new Set(all.map(h => h.id))
  const some = terms.length > 1 || !all.length ? query('OR') : []
  const best = some[0]?.score ?? 0
  return [...all, ...some.filter(h => !seen.has(h.id) && h.score > best * 0.3)].map(h => toolBySlug.get(h.id))
}

export function searchProducts(q, limit = 5) {
  if (!words(q).length) return []
  const typed = words(q).join(' ')
  // While someone is still typing "photosh", a real prefix beats a near spelling of another product.
  const starts = r => ` ${words(products.find(p => p.slug === r.id).name).join(' ')}`.includes(' ' + typed)
  return productIndex.search(typed, { boost: { name: 5 }, prefix: true, fuzzy: t => t.length > 4 ? 0.2 : 0, combineWith: 'AND' })
    .sort((a, b) => starts(b) - starts(a)).slice(0, limit).map(r => products.find(p => p.slug === r.id))
}

/** The product a query names outright, such as "photoshop" or "alternative to google photos". */
export function namedProduct(q) {
  const wanted = words(q).join(' ')
  if (!wanted) return null
  return products.find(p => { const name = words(p.name).join(' '); return name === wanted || name.split(' ').slice(1).join(' ') === wanted })
}

const counts = list => [...list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1])
const popularValues = (field, limit) => counts(tools.flatMap(t => t[field] ?? [])).slice(0, limit).map(([v]) => [v, v])
const recent = (date, days) => !!date && Date.now() - Date.parse(date) <= days * 864e5

// `all: true` means every ticked option must match ("runs on Windows and Linux"). Otherwise any may.
export const FILTERS = [
  { key: 'category', name: 'Category', options: categories.map(c => [c.slug, c.name]), values: t => t.categories },
  { key: 'platform', name: 'Works on', all: true, options: Object.entries(PLATFORMS), values: t => t.platforms },
  { key: 'type', name: 'Type of app', options: [['desktop', 'Desktop'], ['web', 'Web'], ['mobile', 'Mobile'], ['cli', 'Command line'], ['server', 'Self-hosted']],
    values: t => [t.platforms.some(p => ['windows', 'macos', 'linux'].includes(p)) && 'desktop', t.platforms.includes('web') && 'web',
      t.platforms.some(p => ['android', 'ios'].includes(p)) && 'mobile', t.platforms.includes('cli') && 'cli', t.selfHosted && 'server'].filter(Boolean) },
  { key: 'activity', name: 'Project activity', options: [['trending', 'Trending this week'], ['active', 'Changed in the last 90 days'], ['release', 'New release in the last 90 days']], all: true,
    values: t => [t.trending && 'trending', t.status === 'active' && 'active', recent(t.release?.date, 90) && 'release'].filter(Boolean) },
  { key: 'popularity', name: 'Popularity', options: [['50k', 'Over 50,000 stars'], ['10k', 'Over 10,000 stars'], ['under', 'Under 10,000 stars']],
    values: t => t.stars == null ? [] : [t.stars > 50000 && '50k', t.stars > 10000 && '10k', t.stars <= 10000 && 'under'].filter(Boolean) },
  { key: 'setup', name: 'Setup', options: Object.entries(SETUP), values: t => [t.setup] },
  { key: 'license', name: 'Licence', options: counts(tools.map(t => t.license)).map(([l]) => [l, l]), values: t => [t.license] },
  { key: 'integration', name: 'Works with', all: true, options: popularValues('integrations', 18), values: t => t.integrations },
  { key: 'language', name: 'Built with', options: popularValues('language', 14), values: t => t.language ? [t.language] : [] }
]

export const SORTS = {
  relevance: ['Best match', null],
  popular: ['Most popular', (a, b) => (b.stars ?? 0) - (a.stars ?? 0)],
  installs: ['Most installed', (a, b) => b.installs - a.installs],
  trending: ['Trending', (a, b) => (b.trend?.perDay ?? 0) - (a.trend?.perDay ?? 0)],
  updated: ['Recently updated', (a, b) => (b.release?.date ?? '').localeCompare(a.release?.date ?? '')],
  added: ['Recently added', (a, b) => b.added.localeCompare(a.added)],
  name: ['Name', (a, b) => a.name.localeCompare(b.name)]
}

export const PAGE_SIZE = 24

/** Reads untrusted query parameters, keeping only options that exist. */
export function parseQuery(query, fixed = {}) {
  const selected = {}
  for (const f of FILTERS) {
    const raw = fixed[f.key] ?? [query[f.key] ?? []].flat()
    const allowed = new Set(f.options.map(([v]) => v))
    const values = [...new Set(raw)].filter(v => allowed.has(v))
    if (values.length) selected[f.key] = values
  }
  const q = String([query.q ?? ''].flat()[0]).slice(0, 120).trim()
  const sort = Object.hasOwn(SORTS, query.sort) ? query.sort : q ? 'relevance' : 'popular'
  return { q, selected, sort, page: Math.max(1, Math.min(999, parseInt(query.page) || 1)) }
}

const passes = (f, t, wanted) => {
  const have = f.values(t)
  return f.all ? wanted.every(v => have.includes(v)) : wanted.some(v => have.includes(v))
}

export function runSearch({ q, selected, sort, page }) {
  const base = q ? searchTools(q) : tools
  const active = FILTERS.filter(f => selected[f.key])
  const matches = base.filter(t => active.every(f => passes(f, t, selected[f.key])))
  if (SORTS[sort][1]) matches.sort((a, b) => SORTS[sort][1](a, b) || a.name.localeCompare(b.name))

  // Each count shows how many results you would have after ticking that option.
  const facets = Object.fromEntries(FILTERS.map(f => {
    const pool = base.filter(t => active.every(o => (o === f && !f.all) || passes(o, t, selected[o.key])))
    return [f.key, new Map(counts(pool.flatMap(t => f.values(t))))]
  }))
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE))
  page = Math.min(page, pages)
  return { total: matches.length, items: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), facets, page, pages }
}

export function suggest(q) {
  const matches = searchTools(q)
  return {
    products: searchProducts(q, 3).map(p => ({ name: p.name, url: `/alternatives/${p.slug}`, note: `${p.alternatives.length} open alternatives` })),
    tools: matches.slice(0, 6).map(t => ({ name: t.name, url: `/tool/${t.slug}`, note: t.tagline, logo: t.logo ? `/media/${t.slug}.webp` : null })),
    categories: categories.filter(c => words(q).length && words(q).every(w => fold(c.name).split(/\W+/).some(x => x.startsWith(w)))).slice(0, 2)
      .map(c => ({ name: c.name, url: `/category/${c.slug}`, note: 'Category' }))
  }
}
