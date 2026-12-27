import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { categoryBySlug, collections, lists, products, tools, turnedAway } from '../src/catalog.js'
import { LICENSES } from '../src/licenses.js'
import { PLATFORMS, SETUP, COLLABORATION } from '../src/catalog.js'

const unique = (list, what) => {
  const seen = new Set()
  for (const x of list) { assert(!seen.has(x), `Duplicate ${what}: ${x}`); seen.add(x) }
}
const https = (url, where) => assert(URL.canParse(url) && url.startsWith('https://'), `${where}: ${url}`)

test('every tool has complete, valid details', () => {
  for (const t of tools) {
    for (const f of ['name', 'tagline', 'overview', 'limitations', 'added']) assert(t[f]?.trim(), `${t.slug} needs ${f}`)
    for (const f of ['website', 'repo', 'docs']) https(t[f], `${t.slug}.${f}`)
    assert(t.features.length >= 3, `${t.slug} needs at least 3 features`)
    assert(t.categories.length && t.categories.every(c => categoryBySlug.has(c)), `${t.slug} has an unknown category`)
    assert(t.platforms.length && t.platforms.every(p => PLATFORMS[p]), `${t.slug} has an unknown platform`)
    assert(SETUP[t.setup] && COLLABORATION[t.collaboration], `${t.slug} has an unknown setup or collaboration value`)
  }
})

test('every licence is on the approved list', () => {
  for (const t of tools) assert(LICENSES[t.license], `${t.slug}: ${t.license} is not an accepted licence`)
})

test('no tool is listed twice', () => {
  unique(tools.map(t => t.slug), 'slug')
  unique(tools.map(t => t.name.toLowerCase()), 'name')
  unique(tools.map(t => t.repo.toLowerCase().replace(/\/$/, '')), 'repository')
})

test('nothing we turned away is also listed', () => {
  for (const x of turnedAway) assert(!tools.some(t => t.name.toLowerCase() === x.name.toLowerCase()), x.name)
})

test('no archived or missing projects are recommended', () => {
  const bad = tools.filter(t => t.status === 'archived' || t.status === 'missing').map(t => t.slug)
  assert.deepEqual(bad, [], 'Remove these or explain them in turned-away.json')
})

test('comparisons line up with their capabilities', () => {
  unique(products.map(p => p.slug), 'product')
  for (const p of products) {
    assert(categoryBySlug.has(p.category), p.slug)
    assert(p.alternatives.length, `${p.slug} has no alternatives`)
    for (const a of p.alternatives) {
      assert(a.tool?.slug, `${p.slug} names a tool that isn't listed`)
      assert.equal(a.capabilities.length, p.capabilities.length, `${p.slug} / ${a.tool.slug}`)
      assert(a.capabilities.every(c => ['yes', 'partial', 'no'].includes(c)) && ['close', 'partial', 'different'].includes(a.fit), `${p.slug} / ${a.tool.slug}`)
    }
  }
})

test('collections and lists only contain listed tools', () => {
  for (const c of collections) assert((c.tools ?? c.products).length > 2 && (c.tools ?? c.products).every(x => x?.slug), c.slug)
  for (const l of lists) assert(l.items.length && l.items.every(t => typeof l.why(t) === 'string'), l.slug)
})

test('image files exist', () => {
  for (const t of tools) for (const f of [t.logo && `${t.slug}.webp`, ...t.shots.map(s => s.file)].filter(Boolean)) assert(existsSync(new URL(`../public/media/${f}`, import.meta.url)), f)
})
