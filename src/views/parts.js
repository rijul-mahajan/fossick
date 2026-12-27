import { html, raw } from '../html.js'
import { icon } from '../icons.js'
import { categoryBySlug, COLLABORATION, longDate, PLATFORMS, SETUP } from '../catalog.js'
import { FILTERS, SORTS } from '../search.js'

export const num = x => x.toLocaleString('en-GB')
export const compact = x => x >= 1000 ? (x / 1000).toFixed(x < 10000 ? 1 : 0).replace('.0', '') + 'k' : String(x)
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`

export const logo = (t, size = 44) => t.logo
  ? html`<img class="logo" src="/media/${t.slug}.webp" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`
  : html`<span class="logo letter" style="--size:${size}px" aria-hidden="true">${t.name[0]}</span>`

export const saveButton = (t, label = false) => html`<button class="${label ? 'button' : 'icon-button save'} js" type="button" data-save="${t.slug}" data-name="${t.name}" aria-pressed="false" aria-label="Save ${t.name}">${icon('bookmark')}${label && html`<span data-save-label>Save</span>`}</button>`

// Desktop systems collapse to one word when a tool covers all three.
export function platformText(platforms) {
  const names = { ...PLATFORMS, ios: 'iPhone', cli: 'Command line', docker: 'Server' }
  const desktop = ['windows', 'macos', 'linux'].every(p => platforms.includes(p))
  const list = (desktop ? ['Desktop', ...platforms.filter(p => !['windows', 'macos', 'linux'].includes(p)).map(p => names[p])] : platforms.map(p => names[p]))
  return list.length > 3 ? `${list.slice(0, 3).join(', ')} +${list.length - 3}` : list.join(', ')
}

const warning = t => t.status === 'archived' ? 'Archived' : t.status === 'missing' ? 'Source not found' : t.status === 'quiet' ? 'No recent activity' : null

export const card = (t, { why, heading = 'h3' } = {}) => html`
<li class="card" data-slug="${t.slug}">
  <div class="card-head">${logo(t)}
    ${raw(`<${heading}>`)}<a href="/tool/${t.slug}">${t.name}</a>${raw(`</${heading}>`)}
    ${saveButton(t)}</div>
  <p>${t.tagline}</p>
  <div class="card-foot">
    <span>${platformText(t.platforms)}</span>
    ${warning(t) ? html`<span class="flag">${warning(t)}</span>` : why ? html`<span class="why">${why}</span>` : t.stars ? html`<span class="stars" title="${num(t.stars)} GitHub stars">${icon('star', 15)}${compact(t.stars)}<span class="sr"> GitHub stars</span></span>` : ''}
  </div>
</li>`

export const cards = (list, options) => html`<ul class="cards">${list.map(t => card(t, options))}</ul>`

export const ranked = (list, why, { numbered = true } = {}) => html`<ol class="ranked ${numbered ? '' : 'plain'}">${list.map((t, i) => html`
<li data-slug="${t.slug}">${numbered && html`<span class="rank">${i + 1}</span>`}${logo(t, 40)}
  <div><a href="/tool/${t.slug}">${t.name}</a><p>${t.tagline}</p></div>
  <span class="why">${why(t)}</span>${saveButton(t)}</li>`)}</ol>`

// "Photoshop → GIMP, Krita": the idea of the whole site in one row.
export const swap = (p, heading) => html`
<li class="swap"><a href="/alternatives/${p.slug}">
  <span class="swap-from">${heading ? raw(`<${heading}>`) : ''}<s>${p.name}</s>${heading ? raw(`</${heading}>`) : ''}</span>
  <span class="swap-arrow">${icon('arrow', 18)}<span class="sr">can be replaced by</span></span>
  <span class="swap-to">${p.alternatives.slice(0, 3).map(a => html`<span>${logo(a.tool, 26)}${a.tool.name.replace(/ \(.*\)/, '')}</span>`)}</span>
</a></li>`

export const FIT = {
  close: ['Close match', 'Covers most of what people use the original for.'],
  partial: ['Partial match', 'Covers the core job, with gaps you should know about.'],
  different: ['Different approach', 'Solves the same problem in another way.']
}
export const fit = kind => html`<span class="fit fit-${kind}" title="${FIT[kind][1]}">${FIT[kind][0]}</span>`

const MARK = { yes: ['check', 'Yes'], partial: ['minus', 'Partly'], no: ['close', 'No'] }
export const mark = v => html`<span class="mark mark-${v}">${icon(MARK[v][0], 16)}${MARK[v][1]}</span>`

export const privacyText = t => t.thirdPartyService ? 'App runs on your device, using an outside service'
  : t.selfHosted && t.platforms.includes('docker') ? 'On a server you control' : t.platforms.length === 1 && t.platforms[0] === 'web' ? 'In your browser' : 'On your own device'

export const needsText = t => [
  t.selfHosted && t.platforms.includes('docker') && !t.platforms.some(p => ['windows', 'macos', 'linux'].includes(p)) ? 'A computer or server that stays on'
    : t.selfHosted && t.platforms.includes('docker') ? 'Your device, plus a server if you want to sync or share' : 'Your own device',
  t.gpu && 'a recent graphics card is recommended'
].filter(Boolean).join('. ').replace('. a', '. A')

export const toolFacts = [
  ['Works on', t => t.platforms.map(p => PLATFORMS[p]).join(', ')],
  ['Ease of setup', t => SETUP[t.setup]],
  ['Working together', t => COLLABORATION[t.collaboration]],
  ['Where your data lives', privacyText],
  ['Self-hosting', t => t.selfHosted ? 'Yes' : t.platforms.includes('web') ? 'No' : 'Not needed. It runs on your device'],
  ['What you need', needsText],
  ['Licence', t => t.licenseName],
  ['Cost', t => t.paidHosting ? 'Free. Optional paid services exist' : 'Free']
]

const group = (f, result, selected, open) => {
  const chosen = selected[f.key] ?? []
  const options = f.options.filter(([v]) => chosen.includes(v) || result.facets[f.key].get(v))
  return options.length > 0 && html`<details class="filter" name="" data-filter="${f.key}" ${open || chosen.length ? raw('open') : ''}>
  <summary>${f.name}${chosen.length > 0 && html`<span class="count">${chosen.length}</span>`}</summary>
  <fieldset><legend class="sr">${f.name}</legend>${options.map(([v, name]) => html`
    <label><input type="checkbox" name="${f.key}" value="${v}" ${chosen.includes(v) ? raw('checked') : ''}><span>${name}</span><small>${result.facets[f.key].get(v) ?? 0}</small></label>`)}
  </fieldset></details>`
}

export const queryString = (state, changes = {}, hide = []) => {
  const s = { ...state, ...changes }
  const p = new URLSearchParams()
  if (s.q) p.set('q', s.q)
  for (const [k, vs] of Object.entries(s.selected)) if (!hide.includes(k)) for (const v of vs) p.append(k, v)
  if (s.sort !== (s.q ? 'relevance' : 'popular')) p.set('sort', s.sort)
  if (s.page > 1) p.set('page', s.page)
  const text = p.toString()
  return text ? '?' + text : ''
}

/** Filter panel and results. Works as a plain form, and app.js swaps #results in place when it can. */
export function browser({ state, result, path, locked = [], intro }) {
  const link = changes => path + queryString(state, changes, locked)
  const chips = FILTERS.filter(f => !locked.includes(f.key)).flatMap(f => (state.selected[f.key] ?? []).map(v => ({
    name: f.options.find(o => o[0] === v)[1],
    href: link({ page: 1, selected: { ...state.selected, [f.key]: state.selected[f.key].filter(x => x !== v) } })
  })))
  const sorts = Object.entries(SORTS).filter(([k]) => k !== 'relevance' || state.q)
  return html`
<form class="browse" action="${path}" data-browse>
  ${state.q && html`<input type="hidden" name="q" value="${state.q}">`}
  <aside class="filters" id="filters" aria-label="Filters">
    <div class="filters-head"><h2>Filters</h2><button class="icon-button js" type="button" data-filters-close aria-label="Close filters">${icon('close')}</button></div>
    ${FILTERS.filter(f => !locked.includes(f.key)).map((f, i) => group(f, result, state.selected, i < 2))}
    <button class="button primary no-js">Apply filters</button>
    <button class="button primary js filters-done" type="button" data-filters-close>Show ${plural(result.total, 'tool')}</button>
  </aside>
  <section class="results" id="results" aria-label="Results">
    <div class="results-bar">
      <p role="status"><strong>${plural(result.total, 'tool')}</strong>${result.pages > 1 && html`, page ${result.page} of ${result.pages}`}</p>
      <button class="button js filters-open" type="button" data-filters-open aria-controls="filters">${icon('filter')}Filters${chips.length > 0 && html`<span class="count">${chips.length}</span>`}</button>
      <label class="sort">Sort by <select name="sort">${sorts.map(([k, [name]]) => html`<option value="${k}" ${state.sort === k ? raw('selected') : ''}>${name}</option>`)}</select></label>
    </div>
    ${chips.length > 0 && html`<div class="chips">${chips.map(c => html`<a class="chip" href="${c.href}" aria-label="Remove filter ${c.name}">${c.name}${icon('close', 14)}</a>`)}
      <a class="chip-clear" href="${link({ selected: {}, page: 1 })}">Clear all</a></div>`}
    ${intro}
    ${result.total ? cards(result.items, { heading: 'h2' }) : html`<div class="empty"><h2>Nothing matches that combination</h2>
      <p>${chips.length ? 'Remove a filter or two, or start again.' : 'Check the spelling, or describe the job you want to do in a word or two.'}</p>
      <p>${chips.length > 0 && html`<a class="button primary" href="${link({ selected: {}, page: 1 })}">Clear filters</a> `}<a class="button" href="/categories">Browse categories</a> <a class="button" href="/suggest">Suggest a tool</a></p></div>`}
    ${result.pages > 1 && html`<nav class="pages" aria-label="Pages">
      ${result.page > 1 && html`<a class="button" rel="prev" href="${link({ page: result.page - 1 })}">Previous</a>`}
      ${Array.from({ length: result.pages }, (_, i) => i + 1).filter(p => p === 1 || p === result.pages || Math.abs(p - result.page) < 3).map(p => html`<a href="${link({ page: p })}" ${p === result.page ? raw('aria-current="page"') : ''} aria-label="Page ${p}">${p}</a>`)}
      ${result.page < result.pages && html`<a class="button" rel="next" href="${link({ page: result.page + 1 })}">Next</a>`}</nav>`}
  </section>
</form>`
}

export const categoryTile = (c, count) => html`<li><a class="tile" href="/category/${c.slug}">${icon(c.icon, 22)}<span>${c.name}</span><small>${count}</small></a></li>`
export const categoryLinks = t => t.categories.map(c => html`<a class="chip" href="/category/${c}">${categoryBySlug.get(c).name}</a>`)
export { longDate }
