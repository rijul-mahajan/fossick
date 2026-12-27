import compression from 'compression'
import express from 'express'
import { fileURLToPath } from 'node:url'
import { openBookmarks } from './src/bookmarks.js'
import { categories, categoryBySlug, collectionBySlug, collections, listBySlug, lists, productBySlug, products, toolBySlug, tools } from './src/catalog.js'
import { namedProduct, parseQuery, runSearch, searchProducts, suggest } from './src/search.js'
import { SITE } from './src/views/layout.js'
import * as views from './src/views/pages.js'
import { cards } from './src/views/parts.js'

const production = process.env.NODE_ENV === 'production'
// The Google Form that receives suggestions. Tests and forks can point this elsewhere.
const SUGGEST_FORM_URL = process.env.SUGGEST_FORM_URL || 'https://docs.google.com/forms/d/e/1FAIpQLSfE1oSG7RHEnSA2RGYLP-2VJEU5eGvA8dsaUqHrtqIgMdKwXA/formResponse'
const bookmarks = await openBookmarks(process.env.BOOKMARKS_DB ?? (process.env.VERCEL ? '' : fileURLToPath(new URL('./var/bookmarks.sqlite', import.meta.url))))

export const app = express()
app.disable('x-powered-by')
app.set('query parser', 'simple')
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY)
app.use(compression())
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Cross-Origin-Opener-Policy': 'same-origin'
  })
  next()
})
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url)), {
  setHeaders: (res, path) => res.set('Cache-Control', !production ? 'no-cache' : /\/(media|fonts)\//.test(path) ? 'public, max-age=604800' : 'public, max-age=600')
}))

// Pages are the same for everyone and change only when data is refreshed.
app.use((req, res, next) => { if (req.method === 'GET') res.set('Cache-Control', production ? 'public, max-age=300, stale-while-revalidate=3600' : 'no-cache'); next() })

const first = v => String([v ?? ''].flat()[0])
const found = (map, view) => (req, res, next) => { const x = map.get(req.params.slug); x ? res.send(view(x)) : next() }

// shortcut: per-process limiter, use a shared store if you run more than one instance.
const limit = (max, windowMs = 60000) => {
  const hits = new Map()
  setInterval(() => hits.clear(), windowMs).unref()
  return (req, res, next) => {
    const n = (hits.get(req.ip) ?? 0) + 1
    hits.set(req.ip, n)
    n > max ? res.status(429).set('Retry-After', '60').json({ error: 'Too many requests. Try again in a minute.' }) : next()
  }
}

const mostSaved = () => (bookmarks?.top() ?? []).map(r => ({ tool: toolBySlug.get(r.slug), count: r.count })).filter(x => x.tool).slice(0, 50)
const mostSavedList = () => {
  const top = mostSaved()
  const count = new Map(top.map(x => [x.tool, x.count]))
  return { slug: 'most-bookmarked', name: 'Most bookmarked', kind: 'measured', blurb: 'What Fossick visitors save.', items: top.map(x => x.tool),
    signal: 'Ranked by how many browsers have each tool saved on this site.', why: t => `Saved ${count.get(t)} ${count.get(t) === 1 ? 'time' : 'times'}` }
}

const homePage = views.home()
app.get('/', (req, res) => res.send(homePage))
app.get('/search', (req, res) => {
  const state = parseQuery(req.query)
  res.send(views.search({ state, result: runSearch(state), product: namedProduct(state.q) }))
})
app.get('/categories', (req, res) => res.send(views.categoryIndex()))
app.get('/category/:slug', (req, res, next) => {
  const category = categoryBySlug.get(req.params.slug)
  if (!category) return next()
  const state = parseQuery(req.query, { category: [category.slug] })
  res.send(views.category({ category, state, result: runSearch(state) }))
})
app.get('/tool/:slug', found(toolBySlug, views.tool))
app.get('/compare', (req, res) => res.send(views.compare([...new Set([req.query.t ?? []].flat())].map(s => toolBySlug.get(s)).filter(Boolean).slice(0, 4))))
app.get('/alternatives', (req, res) => {
  const q = first(req.query.q).slice(0, 80).trim()
  res.send(views.alternativesIndex(q, q ? searchProducts(q, 50) : products))
})
app.get('/alternatives/:slug', found(productBySlug, views.alternative))
app.get('/discover', (req, res) => res.send(views.discoverIndex(mostSaved())))
app.get('/discover/most-bookmarked', (req, res) => res.set('Cache-Control', 'no-cache').send(views.discover(mostSavedList())))
app.get('/discover/:slug', found(listBySlug, views.discover))
app.get('/collections', (req, res) => res.send(views.collectionIndex()))
app.get('/collections/:slug', found(collectionBySlug, views.collection))
app.get('/saved', (req, res) => res.send(views.saved()))
app.get('/shared', (req, res) => res.send(views.shared({
  name: first(req.query.name).slice(0, 60).trim() || 'Shared collection', list: slugList(req.query.tools)
})))
app.get('/about', (req, res) => res.send(views.about({ countsBookmarks: !!bookmarks })))
app.get('/turned-away', (req, res) => res.send(views.turnedAwayPage()))

const slugList = v => [...new Set(first(v).split(','))].map(s => toolBySlug.get(s)).filter(Boolean).slice(0, 200)

app.get('/suggest', (req, res) => res.send(views.suggestPage()))
app.post('/suggest', limit(5), express.urlencoded({ extended: false, limit: '8kb' }), async (req, res) => {
  const values = Object.fromEntries(['name', 'url', 'category', 'description'].map(k => [k, first(req.body?.[k]).trim().slice(0, 1000)]))
  const fail = (status, error, extra) => res.status(status).send(views.suggestPage({ values, error, ...extra }))
  if (first(req.body?.company)) return res.send(views.suggestPage({ values, sent: true })) // a bot filled in the hidden field
  if (Object.values(values).some(v => !v)) return fail(400, 'Please fill in every field.')
  if (!categories.some(c => c.name === values.category)) return fail(400, 'Please choose a category from the list.')
  if (!URL.canParse(values.url) || !/^https?:$/.test(new URL(values.url).protocol)) return fail(400, 'That address doesn’t look right. It should start with https://')
  const same = u => u.replace(/^https?:\/\/(www\.)?|\/$/g, '').toLowerCase()
  const duplicate = tools.find(t => t.name.toLowerCase() === values.name.toLowerCase() || [t.website, t.repo].some(u => same(u) === same(values.url)))
  if (duplicate) return fail(409, 'We already list that one.', { duplicate })
  try {
    const sent = await fetch(SUGGEST_FORM_URL, {
      method: 'POST', signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ 'entry.1806715086': values.name, 'entry.441835730': values.description, 'entry.1645444266': values.category, 'entry.669532944': values.url })
    })
    if (!sent.ok) throw new Error(`form answered ${sent.status}`)
    res.send(views.suggestPage({ values, sent: true }))
  } catch (e) {
    console.error('Suggestion not delivered:', e.message)
    fail(502, 'We couldn’t send your suggestion just now. Nothing was lost: please try again in a minute.')
  }
})

app.get('/api/suggest', (req, res) => res.json(suggest(first(req.query.q).slice(0, 80))))
app.get('/api/cards', (req, res) => {
  const list = slugList(req.query.tools)
  res.json({ html: String(cards(list, { heading: 'h2' })), tools: list.map(t => ({ slug: t.slug, name: t.name, text: [t.name, t.tagline, ...t.tags].join(' ').toLowerCase() })) })
})
app.post('/api/bookmark', limit(60), express.json({ limit: '1kb' }), (req, res) => {
  const { slug, visitor, on } = req.body ?? {}
  if (!toolBySlug.has(slug) || !/^[\w-]{16,64}$/.test(visitor ?? '') || typeof on !== 'boolean') return res.status(400).json({ error: 'Invalid bookmark' })
  bookmarks?.set(slug, visitor, on)
  res.status(204).end()
})

app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /api/\nDisallow: /search?\nDisallow: /shared\nDisallow: /compare\n\nSitemap: ${SITE.url}/sitemap.xml\n`))
app.get('/sitemap.xml', (req, res) => {
  const urls = ['/', '/search', '/categories', '/alternatives', '/discover', '/collections', '/about', '/turned-away', '/suggest',
    ...categories.map(c => `/category/${c.slug}`), ...products.map(p => `/alternatives/${p.slug}`), ...lists.map(l => `/discover/${l.slug}`), ...collections.map(c => `/collections/${c.slug}`)]
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    urls.map(u => `<url><loc>${SITE.url}${u}</loc></url>`).join('\n')}\n${
    tools.map(t => `<url><loc>${SITE.url}/tool/${t.slug}</loc>${t.checkedAt ? `<lastmod>${t.checkedAt}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`)
})

const wantsJson = req => req.path.startsWith('/api/')
app.use((req, res) => { res.status(404); wantsJson(req) ? res.json({ error: 'Not found' }) : res.send(views.errorPage(404, req.path)) })
app.use((err, req, res, next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500
  if (status === 500) console.error(err)
  if (res.headersSent) return next(err)
  res.status(status).set('Cache-Control', 'no-store')
  wantsJson(req) ? res.json({ error: status === 500 ? 'Server error' : 'Invalid request' }) : res.send(views.errorPage(status === 404 ? 404 : 500, req.path))
})

export default app
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`Fossick is running at http://localhost:${port}`))
}
