import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'

// A stand-in for the suggestion form, so tests never send anything to the real one.
let formStatus = 200, received
const form = createServer((req, res) => { let b = ''; req.on('data', d => b += d).on('end', () => { received = new URLSearchParams(b); res.writeHead(formStatus).end() }) })
let base, server
before(async () => {
  await new Promise(r => form.listen(0, r))
  process.env.SUGGEST_FORM_URL = `http://localhost:${form.address().port}/`
  process.env.BOOKMARKS_DB = ':memory:'
  const { app } = await import('../server.js')
  await new Promise(r => { server = app.listen(0, r) })
  base = `http://localhost:${server.address().port}`
})
after(() => { server.close(); form.close() })
const get = async path => { const r = await fetch(base + path); return { status: r.status, text: await r.text(), headers: r.headers } }

test('every page in the sitemap works, and every internal link leads somewhere', async () => {
  const { text } = await get('/sitemap.xml')
  const queue = [...text.matchAll(/<loc>https?:\/\/[^/]+([^<]*)/g)].map(m => m[1])
  assert(queue.length > 400)
  const seen = new Set(queue)
  const titles = new Map()
  while (queue.length) await Promise.all(queue.splice(0, 20).map(async path => {
    const page = await get(path)
    assert.equal(page.status, 200, path)
    if (/\.\w+$/.test(path)) return
    assert.equal(page.text.match(/<h1[ >]/g)?.length, 1, `${path} needs exactly one h1`)
    assert(!/undefined|\[object |NaN/.test(page.text.replace(/<script[^]*?<\/script>/g, '')), `${path} shows a missing value`)
    for (const [, json] of page.text.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)) JSON.parse(json)
    if (!page.text.includes('name="robots" content="noindex"')) {
      const title = page.text.match(/<title>(.*?)<\/title>/)[1]
      assert(!titles.has(title), `${path} and ${titles.get(title)} share a title: ${title}`)
      titles.set(title, path)
    }
    for (const [, href] of page.text.matchAll(/(?:href|src)="(\/[^"#]*)/g)) {
      const link = href.replaceAll('&amp;', '&')
      if (!seen.has(link) && !link.startsWith('/search?')) { seen.add(link); queue.push(link) }
    }
  }))
})

test('unknown pages are 404 and do not leak details', async () => {
  for (const p of ['/tool/nope', '/category/nope', '/alternatives/__proto__', '/discover/nope', '/collections/x', '/nope', '/%E0%A4%A']) {
    const r = await get(p)
    assert(r.status === 404 || r.status === 400, `${p} gave ${r.status}`)
    assert(!r.text.includes('node_modules'), p)
  }
  assert.equal((await get('/server.js')).status, 404)
})

test('text from the address bar is escaped', async () => {
  const x = encodeURIComponent('"><script>alert(1)</script>')
  for (const p of [`/search?q=${x}`, `/alternatives?q=${x}`, `/shared?name=${x}&tools=gimp`, `/${x}`]) assert(!(await get(p)).text.includes('<script>alert'), p)
  assert.match((await get('/')).headers.get('content-security-policy'), /default-src 'self'/)
})

test('shared collections ignore unknown tools', async () => {
  const { text } = await get('/shared?name=Mine&tools=gimp,nope,gimp,krita')
  assert.match(text, /2 tools, shared by/)
  assert.match(text, /content="noindex"/)
})

test('bookmarks count each browser once, and reject junk', async () => {
  const send = body => fetch(base + '/api/bookmark', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.status)
  assert.equal(await send({ slug: 'gimp', visitor: 'a'.repeat(32), on: true }), 204)
  await send({ slug: 'gimp', visitor: 'a'.repeat(32), on: true })
  await send({ slug: 'gimp', visitor: 'b'.repeat(32), on: true })
  assert.match((await get('/discover/most-bookmarked')).text, /Saved 2 times/)
  await send({ slug: 'gimp', visitor: 'b'.repeat(32), on: false })
  assert.match((await get('/discover/most-bookmarked')).text, /Saved 1 time</)
  assert.equal(await send({ slug: 'nope', visitor: 'a'.repeat(32), on: true }), 400)
  assert.equal(await send({ slug: 'gimp', visitor: 'x', on: true }), 400)
})

test('suggestions report what really happened', async () => {
  const good = { name: 'Example Tool', url: 'https://example.org/tool', category: 'Video', description: 'Edits video' }
  const send = body => fetch(base + '/suggest', { method: 'POST', body: new URLSearchParams(body) })
  assert.equal((await send({ ...good, url: 'javascript:alert(1)' })).status, 400)
  assert.equal((await send({ ...good, name: 'GIMP' })).status, 409)
  assert.equal(received, undefined)
  assert.equal((await send(good)).status, 200)
  assert.equal(received.get('entry.1806715086'), 'Example Tool')
  formStatus = 500
  const failed = await send(good)
  assert.equal(failed.status, 502)
  assert.match(await failed.text(), /couldn’t send/)
  await send(good)
  assert.equal((await send(good)).status, 429)
})
