// Checks every website and documentation link and records failures in data/links.json.
// Run by the scheduled workflow. A link counts as broken only on a definite 404, 410 or DNS failure:
// many healthy sites block automated requests with 403 or 429.
import { readTools, writeData, readData } from '../src/load.js'

const targets = []
for (const t of readTools()) for (const kind of ['website', 'docs']) targets.push({ who: t.slug, kind, url: t[kind] })
for (const p of readData('products.json', [])) targets.push({ who: `product ${p.slug}`, kind: 'website', url: p.website })
const urls = [...new Set(targets.map(t => t.url))].filter(u => !u.startsWith('https://github.com/')) // repositories are checked by refresh.js

async function status(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)' } })
      await res.body?.cancel()
      return res.status
    } catch (e) {
      if (e.cause?.code === 'ENOTFOUND') return 'no such host'
    }
  }
  return 'no answer'
}

const result = {}
const queue = [...urls]
await Promise.all(Array.from({ length: 25 }, async () => {
  while (queue.length) { const u = queue.shift(); result[u] = await status(u) }
}))

const broken = {}
for (const t of targets) if ([404, 410, 'no such host'].includes(result[t.url])) (broken[t.who] ??= []).push(t.kind)
writeData('links.json', { checkedAt: new Date().toISOString().slice(0, 10), broken })

console.log(`Checked ${urls.length} links.`)
for (const t of targets) if (t.url in result && result[t.url] !== 200) console.log(`- ${t.who} ${t.kind}: ${result[t.url]} ${t.url}`)
