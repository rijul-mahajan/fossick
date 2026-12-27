import { html, raw } from '../html.js'
import { icon } from '../icons.js'
import { byStars, categories, categoryBySlug, checkedAt, collections, inCategory, listBySlug, lists, longDate, PLATFORMS, products, SETUP, similar, tools, turnedAway } from '../catalog.js'
import { LICENSES } from '../licenses.js'
import { crumbData, crumbs, page, searchBox, SITE } from './layout.js'
import { browser, cards, categoryLinks, categoryTile, FIT, fit, logo, mark, num, plural, queryString, ranked, saveButton, swap, toolFacts } from './parts.js'

const head = (title, intro, trail) => html`${trail && crumbs(trail)}<header class="page-head"><h1>${title}</h1><p class="lead">${intro}</p></header>`
const more = (href, text) => html`<a class="more" href="${href}">${text}${icon('arrow', 16)}</a>`
const section = (title, link, body, note) => html`<section class="block"><div class="block-head"><h2>${title}</h2>${link}</div>${note && html`<p class="block-note">${note}</p>`}${body}</section>`
const itemList = (items, path) => ({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${SITE.url}/${path}/${x.slug}` })) })
const pick = slugs => slugs.map(s => products.find(p => p.slug === s))

export function home() {
  const top = (slug, count) => listBySlug.get(slug).items.slice(0, count)
  const mini = slug => { const l = listBySlug.get(slug); return html`<div>${html`<div class="block-head"><h2>${l.name}</h2>${more('/discover/' + slug, 'See all')}</div>`}${ranked(l.items.slice(0, 5), l.why)}</div>` }
  const popular = ['productivity', 'photo', 'video', 'notes', 'local-llms', 'security', 'communication', 'design', 'self-hosting', 'audio', 'dev', 'education']
  return page({
    title: SITE.name, path: '/', headerSearch: false, wide: true,
    description: `Search ${tools.length} licence-checked tools that are free and open source, and find what can replace the paid software you use now.`,
    data: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: SITE.url, potentialAction: { '@type': 'SearchAction', target: `${SITE.url}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }],
    body: html`
<section class="hero"><div class="wrap hero-grid">
  <div>
    <h1>Good software, free for&nbsp;good.</h1>
    <p class="lead">Find open-source tools for almost any job, or look up what can replace the app you pay for. We check the licence of every one.</p>
    ${searchBox({ big: true, id: 'home-q' })}
    <p class="tries">Popular: <a href="/search?q=photo+editor">photo editor</a> <a href="/search?q=password+manager">password manager</a> <a href="/alternatives/microsoft-365">Microsoft 365</a> <a href="/alternatives/notion">Notion</a></p>
  </div>
  <div class="board" aria-labelledby="board-title">
    <h2 id="board-title">Swap this for that</h2>
    <ul class="swaps">${pick(['adobe-photoshop', 'microsoft-365', 'google-photos', 'figma', 'spotify', 'lastpass']).map(p => swap(p))}</ul>
    ${more('/alternatives', `All ${products.length} products we can help you replace`)}
  </div>
</div></section>
<div class="wrap">
  <section class="promise" aria-label="What we accept">
    <div><h2>Open source, checked</h2><p>The code is public and the licence is one the Open Source Initiative approves.</p></div>
    <div><h2>Free, all the way</h2><p>The core of each tool works without paying. If a company also sells hosting or extras, we say so.</p></div>
    <div><h2>Honest about limits</h2><p>Each listing tells you what the tool can't do, and we <a href="/turned-away">explain who we turned away</a>.</p></div>
  </section>
  ${section('Browse by category', more('/categories', `All ${categories.length} categories`), html`<ul class="tiles">${popular.map(s => categoryTile(categoryBySlug.get(s), inCategory(s).length))}</ul>`)}
  <section class="block pair">${mini('trending-this-week')}${mini('most-popular')}</section>
  ${section("Editor's picks", more('/discover/editors-picks', 'See all'), cards(pickTools(['libreoffice', 'penpot', 'signal', 'immich', 'handy', 'kdenlive', 'organic-maps', 'super-productivity'])), 'Our opinion: what we would suggest to a friend.')}
  ${section('Ready-made collections', more('/collections', 'All collections'), html`<ul class="shelves">${['adobe-alternatives', 'google-alternatives', 'privacy-first', 'first-home-server', 'private-ai', 'cancel-the-subscription'].map(s => shelf(collections.find(c => c.slug === s)))}</ul>`)}
  <section class="block pair">${mini('community-favourites')}${mini('best-new-projects')}</section>
  ${section('Hidden gems', more('/discover/hidden-gems', 'See all'), cards(pickTools(['losslesscut', 'jasp', 'espanso', 'optikey', 'xournalpp', 'koreader', 'localsend', 'grist'])), 'Our opinion: excellent tools that deserve to be better known.')}
</div>`
  })
}
const pickTools = slugs => slugs.map(s => tools.find(t => t.slug === s))

const collectionTools = c => c.tools ?? [...new Set(c.products.flatMap(p => p.alternatives.map(a => a.tool)))]
const shelf = (c, heading = 'h3') => html`<li><a class="shelf" href="/collections/${c.slug}">
  <span class="shelf-logos">${collectionTools(c).slice(0, 5).map(t => logo(t, 36))}</span>
  ${raw(`<${heading}>`)}${c.name}${raw(`</${heading}>`)}<p>${c.blurb}</p><small>${c.products ? plural(c.products.length, 'product') + ' replaced' : plural(c.tools.length, 'tool')}</small></a></li>`

export function search({ state, result, product }) {
  const title = state.q ? `Results for “${state.q}”` : 'All tools'
  return page({
    title, path: '/search', noindex: !!(state.q || Object.keys(state.selected).length || state.page > 1),
    description: `Search and filter ${tools.length} free, open-source tools by platform, licence, popularity and more.`,
    body: html`<header class="page-head tight"><h1>${title}</h1></header>
${browser({ state, result, path: '/search', intro: product && !Object.keys(state.selected).length && html`<a class="answer" href="/alternatives/${product.slug}"><span><strong>Replacing ${product.name}?</strong> See how ${product.alternatives.length === 1 ? 'the open alternative compares' : `${product.alternatives.length} open alternatives compare`}, feature by feature.</span>${icon('arrow')}</a>` })}`
  })
}

export function categoryIndex() {
  const groups = Map.groupBy(categories, c => c.group)
  return page({
    title: 'Categories', path: '/categories', description: `${categories.length} categories of free, open-source software, from photo editing to self-hosting.`,
    data: [itemList(categories, 'category')],
    body: html`${head('Categories', 'Pick a job. A tool can appear in more than one place.')}
${[...groups].map(([name, list]) => html`<section class="block"><h2>${name}</h2><ul class="category-list">${list.map(c => html`
  <li><a href="/category/${c.slug}">${icon(c.icon, 22)}<span><strong>${c.name}</strong><small>${c.blurb}</small></span><b>${inCategory(c.slug).length}</b></a></li>`)}</ul></section>`)}`
  })
}

export function category({ category: c, state, result }) {
  const plain = !queryString(state, {}, ['category'])
  const swaps = products.filter(p => p.category === c.slug)
  const trail = [['Home', '/'], ['Categories', '/categories'], [c.name]]
  const related = categories.filter(x => x !== c).map(x => [x, inCategory(c.slug).filter(t => t.categories.includes(x.slug)).length]).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5)
  return page({
    title: `Free and open-source ${c.name.replace(/^[A-Z][a-z]/, m => m.toLowerCase())} software`, path: `/category/${c.slug}`, noindex: !plain,
    description: `${c.blurb} ${inCategory(c.slug).length} free, open-source tools with checked licences.`,
    data: [crumbData(trail), itemList(result.items, 'tool')],
    body: html`${crumbs(trail)}<header class="page-head category-head">${icon(c.icon, 34)}<div><h1>${c.name}</h1><p class="lead">${c.blurb}</p></div></header>
${plain && swaps.length > 0 && html`<section class="block"><h2>Replace what you use now</h2><ul class="swaps two">${swaps.map(p => swap(p))}</ul></section>`}
${browser({ state, result, path: `/category/${c.slug}`, locked: ['category'] })}
${related.length > 0 && html`<section class="block"><h2>Related categories</h2><p class="chips">${related.map(([x]) => html`<a class="chip" href="/category/${x.slug}">${x.name}</a>`)}</p></section>`}`
  })
}

const STATUS = {
  active: ['yes', t => `Active. Last change ${longDate(t.pushedAt)}`], steady: ['partial', t => `Slower. Last change ${longDate(t.pushedAt)}`],
  quiet: ['no', t => `No changes since ${longDate(t.pushedAt)}`], archived: ['no', () => 'Archived by its owners'],
  missing: ['no', () => 'We could not find the repository at our last check'], unchecked: ['partial', () => 'Hosted where we cannot check automatically']
}
const host = url => new URL(url).host.replace(/^www\./, '')

function installCommands(t) {
  const list = []
  if (t.flathubId) list.push(['Linux, with Flatpak', `flatpak install flathub ${t.flathubId}`])
  if (t.brewId) list.push([t.brewId.startsWith('cask:') ? 'Mac, with Homebrew' : 'Mac or Linux, with Homebrew', `brew install ${t.brewId.replace('cask:', '--cask ')}`])
  return list
}

export function tool(t) {
  const main = categoryBySlug.get(t.categories[0])
  const trail = [['Home', '/'], [main.name, `/category/${main.slug}`], [t.name]]
  const alike = similar(t)
  const nearby = alike.length < 3 ? byStars(inCategory(main.slug).filter(x => x !== t && !alike.includes(x))).slice(0, 4) : []
  const [tone, statusText] = STATUS[t.status]
  const commands = installCommands(t)
  const matched = t.detectedLicense === t.license
  return page({
    title: `${t.name}: ${t.tagline.charAt(0).toLowerCase() + t.tagline.slice(1)}`, path: `/tool/${t.slug}`,
    description: `${t.overview.split(/(?<=\.) /)[0]} Free and open source (${t.license}). Platforms, features, limits and alternatives.`,
    image: t.shots[0] && `/media/${t.shots[0].file}`,
    data: [crumbData(trail), {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: t.name, description: t.overview, url: t.website, applicationCategory: main.name,
      operatingSystem: t.platforms.map(p => PLATFORMS[p]).join(', '), license: `https://spdx.org/licenses/${t.license}.html`, isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, ...(t.release && { softwareVersion: t.release.tag, dateModified: t.release.date }),
      ...(t.logo && { image: `${SITE.url}/media/${t.slug}.webp` })
    }],
    body: html`${crumbs(trail)}
<header class="tool-head">${logo(t, 84)}
  <div><h1>${t.name}</h1><p class="lead">${t.tagline}</p></div>
  <div class="actions"><a class="button primary" href="${t.website}" rel="noopener">${host(t.website) === 'github.com' ? 'View project' : 'Visit website'}${icon('external', 17)}</a>${saveButton(t, true)}</div>
</header>
${(tone === 'no' || t.brokenLinks.length > 0) && html`<p class="notice">${icon('alert')}<span>${tone === 'no' ? `${statusText(t)}. Consider an alternative below before relying on it.` : 'One of the links on this page failed our last check. The project may have moved.'}</span></p>`}
<div class="tool-grid">
  <div class="tool-main">
    ${t.shots.length > 0 && html`<div class="shots ${t.shots.length > 1 ? 'many' : ''}" ${t.shots.length > 1 ? raw('tabindex="0" role="group" aria-label="Screenshots"') : ''}>${t.shots.map((s, i) => html`<figure><img src="/media/${s.file}" width="${s.width}" height="${s.height}" alt="${s.caption || (s.from === 'Flathub' ? `${t.name} screenshot ${i + 1}` : `Preview image from the ${t.name} website`)}" ${i ? raw('loading="lazy"') : raw('fetchpriority="high"')} decoding="async"></figure>`)}</div>
    <p class="source-note">${t.shots[0].from === 'Flathub' ? 'Screenshots provided by the project, via Flathub.' : `Preview image from ${t.shots[0].from}.`}</p>`}
    <section><h2>What it is</h2><p class="prose">${t.overview}</p></section>
    <section><h2>What it does</h2><ul class="ticks">${t.features.map(f => html`<li>${icon('check', 18)}${f}</li>`)}</ul></section>
    <section class="limits"><h2>Know before you start</h2><p class="prose">${t.limitations}</p></section>
    <section><h2>Get started</h2>
      <p class="links"><a href="${t.docs}" rel="noopener">${icon('book')}Documentation</a>
      ${t.release && html`<a href="${t.release.url}" rel="noopener">${icon('download')}Latest release</a>`}
      <a href="${t.repo}" rel="noopener">${icon('code')}Source code</a></p>
      ${commands.map(([where, cmd]) => html`<div class="command"><span>${where}</span><code>${cmd}</code><button class="icon-button js" type="button" data-copy="${cmd}" aria-label="Copy command: ${where}">${icon('copy', 18)}</button></div>`)}
    </section>
    ${t.replaces.length > 0 && html`<section><h2>Use it instead of</h2><ul class="replaces">${t.replaces.map(r => html`<li><a href="/alternatives/${r.product.slug}">${r.product.name}</a>${fit(r.fit)}</li>`)}</ul></section>`}
  </div>
  <aside class="tool-side">
    <section class="panel assay"><h2>Our checks</h2>
      <dl>
        <div><dt>Licence</dt><dd>${mark('yes')} <strong>${t.licenseName}</strong><small>${t.licenseNote ?? (matched ? `Matches the licence file in its ${host(t.repo)} repository.` : 'As stated by the project.')}</small></dd></div>
        <div><dt>Cost</dt><dd>${mark('yes')} <strong>The software is free</strong><small>${t.paidHosting ? 'The makers also sell optional services. You do not need them.' : 'We found no paid version of this software.'}</small></dd></div>
        <div><dt>Upkeep</dt><dd>${mark(tone)} <strong>${statusText(t)}</strong>${t.release && html`<small>Latest release: ${t.release.tag}, ${longDate(t.release.date)}</small>`}</dd></div>
      </dl>
      ${t.checkedAt ? html`<p class="muted">Checked ${longDate(t.checkedAt)}. <a href="/about#checks">How we check</a></p>` : html`<p class="muted"><a href="/about#checks">How we check</a></p>`}
    </section>
    <section class="panel"><h2>Details</h2><dl class="facts">
      <div><dt>Works on</dt><dd>${t.platforms.map(p => PLATFORMS[p]).join(', ')}</dd></div>
      <div><dt>Setup</dt><dd>${SETUP[t.setup]}</dd></div>
      <div><dt>Self-hosting</dt><dd>${t.selfHosted ? 'Available' : t.platforms.includes('web') ? 'Not offered' : 'Not needed. It runs on your device'}</dd></div>
      ${t.integrations.length > 0 && html`<div><dt>Works with</dt><dd>${t.integrations.join(', ')}</dd></div>`}
      ${t.language && html`<div><dt>Built with</dt><dd>${t.language}</dd></div>`}
      ${t.stars > 0 && html`<div><dt>GitHub stars</dt><dd>${num(t.stars)}${t.trend?.gained > 0 && html`<small>+${num(t.trend.gained)} since ${longDate(t.trend.since)}</small>`}</dd></div>`}
      ${t.installs > 0 && html`<div><dt>Installs, 30 days</dt><dd>${num(t.installs)}<small>${[t.flathubId && 'Flathub', t.brewId && 'Homebrew'].filter(Boolean).join(' and ')} only</small></dd></div>`}
    </dl></section>
    <section><h2 class="sr">Categories and tags</h2><div class="chips">${categoryLinks(t)}${t.tags.map(x => html`<a class="chip quiet" href="/search?q=${encodeURIComponent(x)}">${x}</a>`)}</div></section>
  </aside>
</div>
${alike.length > 0 && html`<section class="block"><div class="block-head"><h2>Similar tools</h2>${more(`/compare?${[t, ...alike.slice(0, 3)].map(x => 't=' + x.slug).join('&')}`, 'Compare side by side')}</div>${cards(alike)}</section>`}
${nearby.length > 0 && html`<section class="block"><div class="block-head"><h2>More in ${main.name}</h2>${more(`/category/${main.slug}`, 'See all')}</div>${cards(nearby)}</section>`}`
  })
}

const compareTable = (caption, columns, rows) => html`<div class="table-scroll" tabindex="0" role="region" aria-label="${caption}"><table><caption class="sr">${caption}</caption>
<thead><tr><td></td>${columns.map(c => html`<th scope="col">${c}</th>`)}</tr></thead>
<tbody>${rows.map(([name, cells]) => html`<tr><th scope="row">${name}</th>${cells.map(c => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div>`

export function compare(list) {
  return page({
    title: list.length ? `Compare ${list.map(t => t.name).join(', ')}` : 'Compare tools', path: '/compare', noindex: true, description: 'Compare open-source tools side by side.',
    body: list.length < 2 ? html`${head('Compare tools', 'Open any tool and choose “Compare side by side” to see it next to similar ones.')}<p><a class="button primary" href="/search">Browse tools</a></p>`
      : html`${head('Side by side', list.map(t => t.name).join(', '))}
${compareTable('Tool comparison', list.map(t => html`<a href="/tool/${t.slug}">${logo(t, 32)}${t.name}</a>`), [
    ...toolFacts.map(([name, f]) => [name, list.map(f)]),
    ['Main features', list.map(t => html`<ul>${t.features.map(f => html`<li>${f}</li>`)}</ul>`)],
    ['Know before you start', list.map(t => t.limitations)],
    ['GitHub stars', list.map(t => t.stars ? num(t.stars) : 'Not counted')], ['Upkeep', list.map(t => STATUS[t.status][1](t))]])}`
  })
}

export function alternativesIndex(q, matches) {
  const groups = categories.map(c => [c, matches.filter(p => p.category === c.slug)]).filter(([, l]) => l.length)
  return page({
    title: 'Open-source alternatives to popular software', path: '/alternatives', noindex: !!q,
    description: `Free, open-source replacements for ${products.length} popular products, including Photoshop, Microsoft 365, Notion and Spotify, compared feature by feature.`,
    data: [itemList(products, 'alternatives')],
    body: html`${head('Find the free alternative', `Look up something you use now. We'll show you what can replace it, how close it gets, and what you'd give up.`)}
<form class="search inline-search" action="/alternatives" role="search" aria-label="Products" data-live-filter="#swap-groups">
  <label class="sr" for="alt-q">Filter products</label>${icon('search')}<input id="alt-q" name="q" type="search" value="${q}" placeholder="Photoshop, Slack, Spotify…" maxlength="80" autocomplete="off"><button class="button primary no-js">Search</button></form>
<div id="swap-groups">
${groups.map(([c, list]) => html`<section class="block swap-group"><h2>${c.name}</h2><ul class="swaps two">${list.map(p => swap(p, 'h3'))}</ul></section>`)}
<div class="empty" ${groups.length ? raw('hidden') : ''} data-empty><h2>We haven't covered that one yet</h2><p>Search all tools instead, or tell us what you'd like to replace.</p><p><a class="button primary" href="/search${q ? '?q=' + encodeURIComponent(q) : ''}">Search all tools</a> <a class="button" href="/suggest">Suggest it</a></p></div>
</div>`
  })
}

const PRODUCT_DATA = { local: 'On your device', vendor: `On the company's servers`, both: `Your device and the company's servers` }
const PRODUCT_COLLAB = { none: 'Made for one person', files: 'Sharing, but not live editing', live: 'Several people at once' }

export function alternative(p) {
  const list = p.alternatives
  const names = list.map(a => a.tool.name)
  const trail = [['Home', '/'], ['Alternatives', '/alternatives'], [p.name]]
  const others = products.filter(x => x !== p && x.category === p.category).slice(0, 6)
  return page({
    title: `${list.length > 1 ? `${list.length} open-source alternatives` : 'The open-source alternative'} to ${p.name}`, path: `/alternatives/${p.slug}`,
    description: `Replace ${p.name} with ${names.slice(0, -1).join(', ')}${names.length > 1 ? ' or ' : ''}${names.at(-1)}. Compare features, platforms, privacy and limits. All free and open source.`,
    data: [crumbData(trail), itemList(list.map(a => a.tool), 'tool')],
    body: html`${crumbs(trail)}
<header class="page-head"><h1>Free alternatives to ${p.name}</h1>
<p class="lead">${p.name} is made by ${p.maker} and used for ${p.purpose.charAt(0).toLowerCase() + p.purpose.slice(1)}. ${list.length > 1 ? `These ${list.length} open-source tools` : 'This open-source tool'} can take its place.</p></header>
<ol class="alts">${list.map(a => html`<li class="alt" data-slug="${a.tool.slug}">
  <div class="alt-head">${logo(a.tool, 56)}<div><h2><a href="/tool/${a.tool.slug}">${a.tool.name}</a></h2>${fit(a.fit)}</div>${saveButton(a.tool)}</div>
  <p>${a.tool.overview.split(/(?<=\.) /)[0]}</p>
  <dl><div><dt>Good for</dt><dd>${a.bestFor}</dd></div><div><dt>Watch for</dt><dd>${a.watchFor}</dd></div></dl>
  <div class="card-foot"><span>${a.tool.license}</span>${a.tool.stars > 0 && html`<span class="stars">${icon('star', 15)}${num(a.tool.stars)}<span class="sr"> GitHub stars</span></span>`}<a href="${a.tool.website}" rel="noopener">Website${icon('external', 15)}</a><a href="${a.tool.repo}" rel="noopener">Source${icon('external', 15)}</a></div>
</li>`)}</ol>
<section class="block"><h2>Side by side</h2>
${compareTable(`${p.name} compared with open-source alternatives`, [html`<span class="proprietary">${p.name}</span>`, ...list.map(a => html`<a href="/tool/${a.tool.slug}">${logo(a.tool, 32)}${a.tool.name}</a>`)], [
    ...p.capabilities.map((c, i) => [c, [mark(p.gaps?.includes(i) ? 'no' : p.limits?.includes(i) ? 'partial' : 'yes'), ...list.map(a => mark(a.capabilities[i]))]]),
    ['Works on', [p.platforms.map(x => PLATFORMS[x]).join(', '), ...list.map(a => toolFacts[0][1](a.tool))]],
    ['Ease of setup', [SETUP[p.setup], ...list.map(a => SETUP[a.tool.setup])]],
    ['Working together', [PRODUCT_COLLAB[p.collaboration], ...list.map(a => toolFacts[2][1](a.tool))]],
    ['Where your data lives', [PRODUCT_DATA[p.data], ...list.map(a => toolFacts[3][1](a.tool))]],
    ['Self-hosting', [p.selfHost ? 'Partly, on paid plans' : 'No', ...list.map(a => toolFacts[4][1](a.tool))]],
    ['What you need', [p.data === 'local' ? 'Your own device' : 'Usually an account', ...list.map(a => toolFacts[5][1](a.tool))]],
    ['Licence', ['Proprietary', ...list.map(a => a.tool.licenseName)]],
    ['Cost', [p.pricing, ...list.map(a => toolFacts[7][1](a.tool))]]])}
<p class="source-note">This is our own reading of each product's public documentation. Features change, so check anything you depend on. Product names belong to their owners, and we have no link to ${p.maker}. <a href="${p.website}" rel="noopener nofollow">About ${p.name}</a></p></section>
${others.length > 0 && html`<section class="block"><h2>Replace something else</h2><ul class="swaps two">${others.map(x => swap(x))}</ul></section>`}
<section class="block legend"><h2>What the labels mean</h2><dl>${Object.keys(FIT).map(k => html`<div><dt>${fit(k)}</dt><dd>${FIT[k][1]}</dd></div>`)}</dl></section>`
  })
}

export function discoverIndex(mostSaved) {
  const all = [...lists.slice(0, 4), { slug: 'most-bookmarked', name: 'Most bookmarked', blurb: mostSaved.length ? 'What Fossick visitors save.' : 'What Fossick visitors save. Nothing here yet.', kind: 'measured', items: mostSaved.map(x => x.tool) }, ...lists.slice(4)]
  const row = l => html`<li><a class="shelf" href="/discover/${l.slug}"><span class="shelf-logos">${l.items.slice(0, 5).map(t => logo(t, 36))}</span><h3>${l.name}</h3><p>${l.blurb}</p></a></li>`
  return page({
    title: 'Discover', path: '/discover', description: 'Trending, popular, new and overlooked open-source software, with the source of each ranking explained.',
    body: html`${head('Discover', 'Two kinds of list: rankings that come from public numbers, and favourites that come from us. We never mix them.')}
<section class="block"><h2>By the numbers</h2><ul class="shelves">${all.filter(l => l.kind === 'measured').map(row)}</ul></section>
<section class="block"><h2>By opinion</h2><ul class="shelves">${all.filter(l => l.kind === 'editorial').map(row)}</ul></section>`
  })
}

export function discover(l) {
  const trail = [['Home', '/'], ['Discover', '/discover'], [l.name]]
  return page({
    title: l.name, path: `/discover/${l.slug}`, description: `${l.blurb} Free, open-source software only.`, noindex: !l.items.length,
    data: [crumbData(trail), itemList(l.items, 'tool')],
    body: html`${head(l.name, l.blurb, trail)}
<p class="signal"><strong>${l.kind === 'editorial' ? 'Our opinion' : 'How this is ranked'}</strong> ${l.signal}</p>
${l.items.length ? ranked(l.items, l.why, { numbered: l.kind === 'measured' }) : html`<div class="empty"><h2>Not enough bookmarks yet</h2><p>This list fills up as visitors save tools. Until then it stays empty, because we don't make numbers up.</p><p><a class="button primary" href="/discover/community-favourites">See the most installed apps</a></p></div>`}
<nav class="chips block" aria-label="More lists">${lists.filter(x => x.slug !== l.slug).map(x => html`<a class="chip" href="/discover/${x.slug}">${x.name}</a>`)}</nav>`
  })
}

export const collectionIndex = () => page({
  title: 'Collections', path: '/collections', description: 'Curated sets of open-source software for leaving Adobe, Google or Microsoft, starting a home server, studying and more.', data: [itemList(collections, 'collections')],
  body: html`${head('Collections', 'Sets of tools chosen for a particular need. You can also make your own from any tools you save.')}<ul class="shelves">${collections.map(c => shelf(c, 'h2'))}</ul>`
})

export function collection(c) {
  const trail = [['Home', '/'], ['Collections', '/collections'], [c.name]]
  return page({
    title: c.name, path: `/collections/${c.slug}`, description: c.blurb, data: [crumbData(trail), itemList(collectionTools(c), 'tool')],
    body: html`${head(c.name, c.blurb, trail)}
${c.products ? html`<ul class="swaps two">${c.products.map(p => swap(p, 'h2'))}</ul><section class="block"><h2>Every tool in this collection</h2>${cards(collectionTools(c))}</section>` : cards(c.tools, { heading: 'h2' })}`
  })
}

export const saved = () => page({
  title: 'Saved tools', path: '/saved', noindex: true, description: 'Tools you saved, with your notes and collections.',
  body: html`<header class="page-head"><h1>Saved tools</h1><p class="lead">Kept in this browser. No account needed.</p></header>
<noscript><p class="notice">Saving needs JavaScript, because your list is stored in your browser and not with us.</p></noscript>
<div data-saved-page><ul class="cards skeletons" aria-hidden="true">${[1, 2, 3].map(() => html`<li class="card skeleton"></li>`)}</ul></div>`
})

export const shared = ({ name, list }) => page({
  title: name, path: '/shared', noindex: true, description: `${name}: a collection of ${plural(list.length, 'open-source tool')} shared from Fossick.`,
  body: html`${head(name, `${plural(list.length, 'tool')}, shared by another visitor. Fossick did not write this collection's name.`)}
${list.length ? html`<p><button class="button primary js" type="button" data-import-shared data-name="${name}" data-tools="${list.map(t => t.slug).join(',')}">${icon('bookmark')}Save this collection</button></p>${cards(list, { heading: 'h2' })}` : html`<div class="empty"><h2>This link doesn't contain any tools</h2><p>It may have been cut short. Ask for it again, or explore our own collections.</p><p><a class="button primary" href="/collections">Browse collections</a></p></div>`}`
})

export function about({ countsBookmarks }) {
  return page({
    title: 'How we choose', path: '/about', description: 'The rules every tool on Fossick must meet, how we check them, and what we do with your data.',
    body: html`<article class="article"><h1>How we choose</h1>
<p class="lead">To fossick is to search for gold in ground others have already walked over. It's an Australian and New Zealand word, and it happens to start with FOSS: free and open-source software.</p>
<h2>The rules</h2>
<ul><li>The source code is public.</li><li>The licence is approved by the Open Source Initiative. “Source available” and “fair code” licences don't count.</li>
<li>You can use the core of the software for as long as you like without paying.</li><li>There are no artificial limits designed to push you towards a paid plan.</li><li>People still look after it.</li></ul>
<p>Some projects come in several editions. We assess one edition and name it. A tool can still be listed if a company sells hosting, support or extra features around it, and the listing will say so.</p>
<p>Popularity can't buy an exception. See <a href="/turned-away">the well-known tools we turned away</a>.</p>
<h2 id="checks">How we check</h2>
<p>The first listings were drafted with the help of AI, so <a href="/suggest">corrections are welcome</a>. A scheduled job compares each one with public sources and reports anything that needs attention:</p>
<ul><li><strong>Licence, activity and stars</strong> come from the project's code host. If the detected licence differs from ours, the listing is flagged for review.</li>
<li><strong>Releases</strong> come from ecosyste.ms and Flathub. <strong>Installs</strong> come from Flathub and Homebrew.</li>
<li><strong>Links</strong> are tested, and pages with a broken link carry a warning.</li><li><strong>Archived or silent projects</strong> are marked on the listing.</li></ul>
<p>Automation can't read a licence like a lawyer, and feature comparisons are our own judgement. ${checkedAt && `The last check ran on ${longDate(checkedAt)}.`}</p>
<h2>Rankings</h2><p>Lists based on numbers say where the numbers come from. Lists based on opinion say that too. Nobody can pay for a place in either, and we use no affiliate links.</p>
<h2>Accepted licences</h2><p>${Object.entries(LICENSES).map(([id, [name]]) => html`<a class="chip quiet" href="/search?license=${id}">${name}</a> `)}</p>
<h2 id="privacy">Privacy</h2>
<p>There are no accounts, cookies, adverts or analytics, and pages load nothing from other companies. Your saved tools, notes and collections stay in this browser's storage. When you share a collection, the link contains its name and tools but never your notes.</p>
${countsBookmarks ? html`<p>To build the <a href="/discover/most-bookmarked">most bookmarked</a> list, your browser tells us when you save or remove a tool. We store a scrambled code that can't be linked across tools or back to you. Turn on Global Privacy Control or Do Not Track and nothing is sent.</p>` : html`<p>This copy of Fossick does not count bookmarks.</p>`}
<p>If you suggest a tool, what you type goes to a Google Form that we read.</p></article>`
  })
}

export const turnedAwayPage = () => page({
  title: 'Tools we turned away', path: '/turned-away', description: 'Popular tools that are not on Fossick, why their licences or limits rule them out, and what to use instead.',
  body: html`${head('Tools we turned away', `These are good products that many people expect to find here. Each one breaks a rule on licence or cost, so we list something else.`)}
<ul class="turned">${turnedAway.map(x => html`<li><h2>${x.name}</h2><div><p>${x.why} <a href="${x.source}" rel="noopener">Source</a></p>
<p class="instead">We list ${x.instead.map((t, i) => html`${i ? ' and ' : ''}<a href="/tool/${t.slug}">${logo(t, 24)}${t.name}</a>`)}</p></div></li>`)}</ul>
<p class="block">Has something changed? <a href="/suggest">Tell us</a>, and we'll look again.</p>`
})

export function suggestPage({ values = {}, error, sent, duplicate } = {}) {
  const field = (name, label, attrs, hint) => html`<div class="field"><label for="${name}">${label}</label>${hint && html`<small id="${name}-hint">${hint}</small>`}<input id="${name}" name="${name}" value="${values[name]}" ${hint ? raw(`aria-describedby="${name}-hint"`) : ''} required ${raw(attrs)}></div>`
  return page({
    title: 'Suggest a tool', path: '/suggest', description: 'Suggest a free, open-source tool for the directory.',
    body: html`<div class="article"><h1>Suggest a tool</h1>
${sent ? html`<p class="lead">Thank you. Your suggestion of ${values.name} has been sent.</p><p>We'll check its licence and terms before deciding.</p><p><a class="button primary" href="/suggest">Suggest another</a> <a class="button" href="/">Back to the home page</a></p>` : html`
<p class="lead">Know something that belongs here? It needs an open-source licence and must be free to use. <a href="/about">Read the rules</a></p>
${error && html`<p class="notice" role="alert">${icon('alert')}<span>${error}${duplicate && html` <a href="/tool/${duplicate.slug}">See ${duplicate.name}</a>`}</span></p>`}
<form method="post" action="/suggest" class="stack">
${field('name', 'Name', 'maxlength="80"')}
${field('url', 'Website or source code', 'type="url" maxlength="300" placeholder="https://"')}
<div class="field"><label for="category">Category</label><select id="category" name="category" required><option value="">Choose one</option>${categories.map(c => html`<option ${values.category === c.name ? raw('selected') : ''}>${c.name}</option>`)}</select></div>
<div class="field"><label for="description">What does it do, and why is it good?</label><textarea id="description" name="description" rows="4" maxlength="1000" required>${values.description}</textarea></div>
<div class="trap" aria-hidden="true"><label>Leave this empty <input name="company" tabindex="-1" autocomplete="off"></label></div>
<button class="button primary">Send suggestion</button></form>`}</div>`
  })
}

export const errorPage = (status, path) => page({
  title: status === 404 ? 'Page not found' : 'Something went wrong', path, noindex: true, description: 'Error',
  body: html`<div class="empty big"><h1>${status === 404 ? `There's nothing here` : 'Something went wrong on our side'}</h1>
<p>${status === 404 ? 'The page may have moved, or the tool may no longer meet our rules.' : 'Please try again in a moment.'}</p>
<p><a class="button primary" href="/search">Browse all tools</a> <a class="button" href="/alternatives">Find an alternative</a></p></div>`
})
