const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]

/** Builds an element. Strings always become text, never HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) k.startsWith('on') ? node.addEventListener(k.slice(2), v) : k in node && k !== 'list' ? node[k] = v : node.setAttribute(k, v)
  node.append(...children.filter(c => c != null && c !== false))
  return node
}

let toastTimer
export function toast(text, action) {
  const box = $('[data-toast]')
  box.replaceChildren(text, ...(action ? [el('button', { type: 'button', onclick: () => { box.classList.remove('on'); action.run() } }, action.name)] : []))
  box.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => box.classList.remove('on'), action ? 7000 : 3500)
}

// ---- Saved tools, kept in this browser ----
const KEY = 'fossick:saved'
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/
const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : ''

/** Rebuilds the store from unknown data, so a damaged or hand-edited file can't break the page. */
export function clean(data) {
  const out = { items: {}, collections: {} }
  for (const [id, c] of Object.entries(data?.collections ?? {})) if (SLUG.test(id) && text(c?.name, 60).trim()) out.collections[id] = { name: text(c.name, 60).trim(), description: text(c.description, 300) }
  for (const [slug, i] of Object.entries(data?.items ?? {})) if (SLUG.test(slug)) out.items[slug] = {
    note: text(i?.note, 2000), added: Number.isFinite(i?.added) ? i.added : Date.now(),
    collections: Array.isArray(i?.collections) ? [...new Set(i.collections.filter(id => Object.hasOwn(out.collections, id)))] : []
  }
  return out
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))) } catch { return clean() } }
/** Reads, changes and writes in one go, so two open tabs don't undo each other. */
export function change(fn) {
  const data = load()
  fn(data)
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { toast('Your browser would not let us save that. Its storage may be full or turned off.'); return false }
  paintSaved()
  return true
}

function paintSaved() {
  const { items } = load()
  const n = Object.keys(items).length
  const badge = $('[data-saved-count]')
  badge.textContent = n
  badge.hidden = !n
  for (const b of $$('[data-save]')) {
    const on = Object.hasOwn(items, b.dataset.save)
    b.setAttribute('aria-pressed', on)
    const label = $('[data-save-label]', b)
    if (label) label.textContent = on ? 'Saved' : 'Save'
  }
}

export function countBookmark(slug, on) {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return
  try {
    // randomUUID only exists on https and localhost.
    let visitor = localStorage.getItem('fossick:visitor')
    if (!visitor) localStorage.setItem('fossick:visitor', visitor = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''))
    fetch('/api/bookmark', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, visitor, on }), keepalive: true }).catch(() => {})
  } catch {}
}

export function setSaved(slug, name, on) {
  let previous
  const done = change(d => {
    previous = d.items[slug]
    if (on) d.items[slug] ??= { note: '', added: Date.now(), collections: [] }
    else delete d.items[slug]
  })
  if (!done) return
  countBookmark(slug, on)
  dispatchEvent(new CustomEvent('saved-changed'))
  toast(on ? `Saved ${name}` : `Removed ${name}`, on
    ? !location.pathname.startsWith('/saved') && { name: 'View saved', run: () => { location.href = '/saved' } }
    : { name: 'Undo', run: () => { change(d => { d.items[slug] = previous }); countBookmark(slug, true); dispatchEvent(new CustomEvent('saved-changed')) } })
}

export async function copy(value, message) {
  try { await navigator.clipboard.writeText(value); toast(message) } catch { prompt('Copy this:', value) }
}

document.addEventListener('click', e => {
  const b = e.target.closest?.('button')
  if (!b) return
  const d = b.dataset
  if ('save' in d) setSaved(d.save, d.name, b.getAttribute('aria-pressed') !== 'true')
  else if ('copy' in d) copy(d.copy, 'Command copied')
  else if ('themeToggle' in d) {
    const dark = (document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
    document.documentElement.dataset.theme = dark ? 'light' : 'dark'
    try { localStorage.setItem('fossick:theme', document.documentElement.dataset.theme) } catch {}
  } else if ('menu' in d) menu(b.getAttribute('aria-expanded') !== 'true')
  else if ('filtersOpen' in d) filters(true)
  else if ('filtersClose' in d) filters(false)
  else if ('importShared' in d) {
    const id = `c${Date.now().toString(36)}`
    const slugs = d.tools.split(',')
    if (change(data => {
      data.collections[id] = { name: d.name, description: '' }
      for (const s of slugs) (data.items[s] ??= { note: '', added: Date.now(), collections: [] }).collections.push(id)
    })) { slugs.forEach(s => countBookmark(s, true)); location.href = `/saved#${id}` }
  }
})

function menu(open) {
  $('#nav').classList.toggle('open', open)
  $('[data-menu]').setAttribute('aria-expanded', open)
}
function filters(open) {
  $('#filters').classList.toggle('open', open)
  for (const x of $$('.top, .bottom, .results, .skip')) x.inert = open
  ;(open ? $('[data-filters-close]') : $('[data-filters-open]'))?.focus()
}

addEventListener('keydown', e => {
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('input, textarea, select, dialog')) {
    const box = $('[data-suggest] input')
    if (box) { e.preventDefault(); box.focus(); box.select() }
  }
  if (e.key === 'Escape') {
    if ($('#filters.open')) filters(false)
    if ($('#nav.open')) { menu(false); $('[data-menu]').focus() }
  }
  if (e.key === 'Tab' && $('#filters.open')) {
    const stops = $$('button, summary, input', $('#filters')).filter(x => x.offsetParent)
    const edge = e.shiftKey ? stops[0] : stops.at(-1)
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? stops.at(-1) : stops[0]).focus() }
  }
})

// ---- Search suggestions ----
for (const form of $$('[data-suggest]')) {
  const input = $('input', form), list = $('[role=listbox]', form)
  let timer, request, options = [], at = -1
  const close = () => { clearTimeout(timer); request?.abort(); list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant') }
  const move = to => {
    options[at]?.setAttribute('aria-selected', 'false')
    at = to
    const o = options[at]
    if (!o) return input.removeAttribute('aria-activedescendant')
    o.setAttribute('aria-selected', 'true')
    o.scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', o.id)
  }
  const go = o => { location.href = o.dataset.url }
  const show = data => {
    options = []
    const groups = [['Replace', data.products], ['Tools', data.tools], ['Categories', data.categories]].filter(g => g[1].length)
    list.replaceChildren(...groups.map(([name, items]) => {
      const heading = el('div', { className: 'group', id: `${list.id}-${name}` }, name)
      return el('div', { role: 'group', 'aria-labelledby': heading.id }, heading, ...items.map(x => {
        const o = el('div', { role: 'option', id: `${list.id}-${options.length}`, 'aria-selected': 'false', onclick: () => go(o) },
          x.logo ? el('img', { className: 'logo', src: x.logo, alt: '', width: 32, height: 32 }) : name === 'Tools' && el('span', { className: 'logo letter', ariaHidden: 'true' }, x.name[0]), el('div', {}, el('span', {}, x.name), el('small', {}, x.note)))
        o.dataset.url = x.url
        options.push(o)
        return o
      }))
    }))
    at = -1
    input.removeAttribute('aria-activedescendant')
    list.hidden = !options.length
    input.setAttribute('aria-expanded', !!options.length)
  }
  const ask = () => {
    clearTimeout(timer); request?.abort()
    const q = input.value.trim()
    if (q.length < 2) return close()
    timer = setTimeout(async () => {
      request = new AbortController()
      try {
        const r = await fetch('/api/suggest?q=' + encodeURIComponent(q), { signal: request.signal })
        if (r.ok) show(await r.json())
      } catch {} // Suggestions are a bonus. Pressing Enter still searches.
    }, 90)
  }
  input.addEventListener('input', ask)
  input.addEventListener('focus', () => { if (list.hidden && input.value.trim().length > 1 && document.activeElement === input) ask() })
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!list.hidden) e.preventDefault(); close() }
    else if (list.hidden) return
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(at + 1 >= options.length ? -1 : at + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(at < 0 ? options.length - 1 : at - 1) }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); go(options[at]) }
  })
  list.addEventListener('mousedown', e => e.preventDefault()) // keep focus in the box while clicking
  input.addEventListener('blur', close)
  form.addEventListener('submit', close)
}

// ---- Filters: same URLs as the plain form, swapped in place ----
const browse = $('[data-browse]')
if (browse) {
  let request
  const url = () => {
    const p = new URLSearchParams(new FormData(browse))
    if (p.get('sort') === (p.get('q') ? 'relevance' : 'popular')) p.delete('sort')
    return location.pathname + (p.size ? '?' + p : '')
  }
  const visit = async (href, push = true) => {
    request?.abort()
    const mine = request = new AbortController()
    $('#results').setAttribute('aria-busy', 'true')
    try {
      const r = await fetch(href, { signal: mine.signal })
      if (!r.ok) throw new Error(r.status)
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html')
      // Keep the visitor's open groups and keyboard position.
      const open = new Set($$('.filter[open]').map(x => x.dataset.filter))
      const active = document.activeElement, id = active?.name && [active.name, active.value]
      const scroll = $('#filters').scrollTop, panel = $('#filters').classList.contains('open')
      for (const f of $$('.filter', doc)) f.open = f.open || open.has(f.dataset.filter)
      const inner = $$('.filter fieldset').map(f => [f.closest('details').dataset.filter, f.scrollTop])
      $('#filters').replaceChildren(...$('#filters', doc).childNodes)
      $('#results').replaceChildren(...$('#results', doc).childNodes)
      for (const [k, top] of inner) { const f = $(`[data-filter="${k}"] fieldset`); if (f) f.scrollTop = top }
      $('#filters').scrollTop = scroll
      if (id) (id[0] === 'sort' ? $('select[name=sort]') : $$('input', browse).find(x => x.name === id[0] && x.value === id[1]))?.focus({ preventScroll: true })
      if (panel) $('#results').inert = true
      if (push) history.pushState(null, '', href)
      paintSaved()
      $('#results').removeAttribute('aria-busy')
      return true
    } catch (e) {
      if (e.name !== 'AbortError') location.href = href // let the browser show the real page or error
    }
  }
  browse.addEventListener('change', () => visit(url()))
  browse.addEventListener('submit', e => { e.preventDefault(); visit(url()) })
  browse.addEventListener('click', async e => {
    const a = e.target.closest('a.chip, a.chip-clear, .pages a, .empty a[href^="?"]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || new URL(a.href).pathname !== location.pathname) return
    e.preventDefault()
    if (await visit(a.getAttribute('href')) && a.closest('.pages')) { $('#main').focus({ preventScroll: true }); browse.scrollIntoView() }
  })
  addEventListener('popstate', () => visit(location.href, false))
}

// ---- Instant filter on the alternatives page ----
const live = $('[data-live-filter]')
if (live) {
  const input = $('input', live), box = $(live.dataset.liveFilter), empty = $('[data-empty]', box)
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const rows = $$('.swap', box).map(li => [li, plain(li.textContent + ' ' + li.closest('section').firstElementChild.textContent)])
  const run = () => {
    const words = plain(input.value).split(/\s+/).filter(Boolean)
    for (const [li, t] of rows) li.hidden = !words.every(w => t.includes(w))
    for (const s of $$('.swap-group', box)) s.hidden = !$('.swap:not([hidden])', s)
    empty.hidden = rows.some(([li]) => !li.hidden)
    $('a.primary', empty).href = '/search?q=' + encodeURIComponent(input.value.trim())
  }
  // A server-filtered page only holds its matches, so changing the words there reloads the full list.
  if (!new URLSearchParams(location.search).get('q')) { input.addEventListener('input', run); live.addEventListener('submit', e => e.preventDefault()); if (input.value) run() }
}

paintSaved()
addEventListener('storage', e => { if (e.key === KEY) { paintSaved(); dispatchEvent(new CustomEvent('saved-changed')) } })
if ($('[data-saved-page]')) import('/saved.js')
