import { change, clean, copy, countBookmark, el, load, setSaved, toast } from '/app.js'

const page = document.querySelector('[data-saved-page]')
let cards = new Map(), query = '', current = decodeURIComponent(location.hash.slice(1))
const plural = n => `${n} ${n === 1 ? 'tool' : 'tools'}`

const button = (name, onclick, className = 'button') => el('button', { type: 'button', className, onclick }, name)
const empty = (title, body, ...actions) => el('div', { className: 'empty' }, el('h2', {}, title), el('p', {}, body), el('p', {}, ...actions))
const link = (name, href, className = 'button') => el('a', { href, className }, name)

async function refresh() {
  const slugs = Object.keys(load().items)
  const missing = slugs.filter(s => !cards.has(s))
  try {
    // Kept short enough for any URL limit.
    for (let i = 0; i < missing.length; i += 60) {
      const batch = missing.slice(i, i + 60)
      const r = await fetch('/api/cards?tools=' + batch.join(','))
      if (!r.ok) throw new Error(r.status)
      const data = await r.json()
      const doc = new DOMParser().parseFromString(data.html, 'text/html')
      for (const t of data.tools) cards.set(t.slug, { ...t, node: doc.querySelector(`[data-slug="${t.slug}"]`) })
      for (const s of batch) if (!cards.has(s)) cards.set(s, null)
    }
    draw()
  } catch {
    page.replaceChildren(empty('We couldn’t load your saved tools', 'They’re still safe in this browser. Check your connection and try again.', button('Try again', refresh, 'button primary')))
  }
}

function dialog(title, action, fields, submit) {
  const inputs = fields.map(f => el(f.long ? 'textarea' : 'input', { id: 'd-' + f.name, name: f.name, value: f.value ?? '', maxLength: f.max, required: !f.long }))
  const box = el('dialog', { 'aria-labelledby': 'd-title', onclose: () => box.remove() },
    el('form', { method: 'dialog', onsubmit: () => submit(Object.fromEntries(inputs.map(i => [i.name, i.value.trim()]))) },
      el('h2', { id: 'd-title' }, title),
      ...fields.map((f, i) => el('div', { className: 'field' }, el('label', { htmlFor: 'd-' + f.name }, f.label), inputs[i])),
      el('div', { className: 'row' }, button('Cancel', () => box.close()), el('button', { className: 'button primary' }, action))))
  document.body.append(box)
  box.showModal()
}

function editCollection(id) {
  const c = load().collections[id]
  dialog(c ? 'Edit collection' : 'New collection', c ? 'Save' : 'Create', [
    { name: 'name', label: 'Name', value: c?.name, max: 60 }, { name: 'description', label: 'Description (optional)', value: c?.description, max: 300, long: true }
  ], v => {
    if (!v.name) return
    const key = id ?? 'c' + Date.now().toString(36)
    if (change(d => { d.collections[key] = v })) select(key)
  })
}

function select(id) {
  current = id
  history.replaceState(null, '', location.pathname + (id ? '#' + id : ''))
  draw()
}

function removeCollection(id) {
  const before = load()
  change(d => { delete d.collections[id]; for (const i of Object.values(d.items)) i.collections = i.collections.filter(x => x !== id) })
  select('')
  toast(`Deleted ${before.collections[id].name}. Its tools are still saved.`, { name: 'Undo', run: () => {
    change(d => { d.collections[id] = before.collections[id]; for (const [s, i] of Object.entries(before.items)) if (i.collections.includes(id) && d.items[s]) d.items[s].collections.push(id) })
    select(id)
  } })
}

function share(name, slugs) {
  const url = `${location.origin}/shared?${new URLSearchParams({ name, tools: slugs.join(',') })}`
  if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: name, url }).catch(() => {})
  else copy(url, 'Link copied. Your notes are not included.')
}

function exportFile() {
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(load(), null, 2)], { type: 'application/json' })), download: 'fossick-saved.json' })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

async function importFile(file) {
  if (!file) return
  try {
    const raw = JSON.parse(await file.text())
    if (typeof raw?.items !== 'object' || !raw.items) throw new Error('wrong file')
    const incoming = clean(raw)
    let added = []
    if (!change(d => {
      Object.assign(d.collections, incoming.collections)
      for (const [slug, i] of Object.entries(incoming.items)) {
        const mine = d.items[slug]
        if (!mine) { d.items[slug] = i; added.push(slug) }
        else { mine.note ||= i.note; mine.collections = [...new Set([...mine.collections, ...i.collections])] }
      }
    })) return
    added.forEach(s => countBookmark(s, true))
    toast(`Imported ${plural(added.length)}`)
    refresh()
  } catch { toast('That file isn’t a Fossick export.') }
}

function savedCard(slug, item, collections) {
  const info = cards.get(slug)
  if (!info) return el('li', { className: 'card' }, el('div', { className: 'card-head' }, el('h2', {}, slug)), el('p', {}, 'This tool is no longer listed. It may have closed its source or changed its licence.'), button('Remove', () => setSaved(slug, slug, false)))
  const node = info.node.cloneNode(true)
  const note = el('textarea', { value: item.note, placeholder: 'Add a note', maxLength: 2000, rows: 1, 'aria-label': `Note about ${info.name}` })
  note.addEventListener('change', () => { if (change(d => { if (d.items[slug]) d.items[slug].note = note.value })) toast('Note saved') })
  const names = Object.entries(collections)
  node.append(el('div', { className: 'card-extra' }, note, names.length > 0 && el('details', {}, el('summary', {}, 'Collections'),
    ...names.map(([id, c]) => el('label', {}, el('input', { type: 'checkbox', checked: item.collections.includes(id), onchange: e => {
      const on = e.target.checked
      change(d => { const i = d.items[slug]; if (i) i.collections = on ? [...new Set([...i.collections, id])] : i.collections.filter(x => x !== id) })
      drawChips()
      if (!on && current === id) draw()
    } }), c.name)))))
  return node
}

let chips, list
function drawChips() {
  const { items, collections } = load()
  const chip = (id, name, n) => el('button', { type: 'button', className: 'chip', 'aria-pressed': String(current === id), onclick: () => select(id) }, name, el('small', {}, String(n)))
  chips.replaceChildren(chip('', 'All saved', Object.keys(items).length),
    ...Object.entries(collections).map(([id, c]) => chip(id, c.name, Object.values(items).filter(i => i.collections.includes(id)).length)),
    el('button', { type: 'button', className: 'chip quiet', onclick: () => editCollection() }, '+ New collection'))
}

function drawList() {
  const { items, collections } = load()
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const all = Object.entries(items).filter(([, i]) => !current || i.collections.includes(current)).sort((a, b) => b[1].added - a[1].added)
  const shown = all.filter(([slug, i]) => words.every(w => `${cards.get(slug)?.text ?? slug} ${i.note.toLowerCase()}`.includes(w)))
  list.replaceChildren(shown.length ? el('ul', { className: 'cards' }, ...shown.map(([s, i]) => savedCard(s, i, collections)))
    : all.length ? empty('Nothing saved matches that', 'Try fewer words, or look in all saved tools.', button('Clear search', () => { query = ''; draw() }))
      : empty('This collection is empty', 'Open “Collections” on any saved tool to add it here.', button('Show all saved', () => select(''))))
  for (const b of list.querySelectorAll('[data-save]')) b.setAttribute('aria-pressed', 'true')
}

function draw() {
  const { items, collections } = load()
  if (current && !Object.hasOwn(collections, current)) current = ''
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => importFile(e.target.files[0]) })
  if (!Object.keys(items).length && !Object.keys(collections).length) {
    return page.replaceChildren(file, empty('Nothing saved yet', 'Press the bookmark on any tool and it will wait for you here.', link('Browse tools', '/search', 'button primary'), link('Find an alternative', '/alternatives'), button('Import a list', () => file.click())))
  }
  chips = el('div', { className: 'chips collections-row', role: 'group', 'aria-label': 'Collections' })
  list = el('div')
  const search = el('input', { type: 'search', value: query, placeholder: 'Search names, tags and notes', 'aria-label': 'Search saved tools', oninput: e => { query = e.target.value; drawList() } })
  const c = collections[current]
  const slugs = Object.entries(items).filter(([s, i]) => i.collections.includes(current) && cards.get(s)).map(([s]) => s)
  page.replaceChildren(file, el('div', { className: 'saved-bar' }, el('div', { className: 'search saved-search' }, search), button('Export', exportFile), button('Import', () => file.click())), chips,
    ...(c ? [el('div', { className: 'saved-collection' }, el('div', {}, el('h2', {}, c.name), c.description && el('p', { className: 'muted' }, c.description)),
      slugs.length > 0 && button('Share', () => share(c.name, slugs), 'button primary'), button('Edit', () => editCollection(current)), button('Delete', () => removeCollection(current)))] : []), list)
  drawChips()
  drawList()
}

addEventListener('saved-changed', refresh)
refresh()
