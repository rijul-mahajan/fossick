import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseQuery, runSearch, searchTools, suggest } from '../src/search.js'

const top = (q, n = 5) => searchTools(q).slice(0, n).map(t => t.slug)

test('finds tools by name, typo, job and the product they replace', () => {
  assert.equal(top('kdenlive')[0], 'kdenlive')
  assert(top('kdenlvie').includes('kdenlive'))
  assert(top('password manager').includes('keepassxc'))
  assert(top('photoshop').includes('gimp'))
  assert(top('fotoshop').includes('gimp'))
  assert.deepEqual(searchTools('zzqqxxzz'), [])
})

test('suggestions put the matching product first', () => {
  assert.equal(suggest('photosh').products[0].url, '/alternatives/adobe-photoshop')
  assert.deepEqual(suggest(''), { products: [], tools: [], categories: [] })
})

test('filters combine: any licence, but every chosen platform', () => {
  const run = q => runSearch(parseQuery(q))
  const all = run({}).total, linux = run({ platform: 'linux' }).total, android = run({ platform: ['linux', 'android'] }).total
  const mit = run({ license: 'MIT' }).total, either = run({ license: ['MIT', 'Apache-2.0'] }).total
  const both = run({ platform: 'linux', category: 'photo' }).total
  assert(linux < all && android < linux && either > mit && both < linux && both > 0)
})

test('ignores unknown filters, sorts and page numbers', () => {
  const state = parseQuery({ platform: 'toaster', sort: 'constructor', page: '-3', __proto__: { x: 1 } })
  const r = runSearch(state)
  assert.equal(r.page, 1)
  assert.equal(r.total, runSearch(parseQuery({})).total)
  assert(runSearch(parseQuery({ page: '9999' })).items.length > 0)
})
