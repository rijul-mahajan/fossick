import { html, raw } from '../html.js'
import { icon, nugget } from '../icons.js'
import { checkedAt, longDate } from '../catalog.js'

export const SITE = {
  name: 'Fossick',
  url: (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, ''),
  repo: process.env.REPO_URL || ''
}

const NAV = [['/alternatives', 'Alternatives'], ['/categories', 'Categories'], ['/discover', 'Discover'], ['/collections', 'Collections']]

// "<" is escaped so data can never close the script element early.
const jsonLd = data => raw(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`)

export const searchBox = ({ q = '', big = false, id = 'q' } = {}) => html`
<form class="search ${big ? 'search-big' : ''}" action="/search" role="search" aria-label="Site" data-suggest>
  <label class="sr" for="${id}">Search tools or the software you want to replace</label>
  ${icon('search')}
  <input id="${id}" name="q" type="search" value="${q}" placeholder="${big ? 'Try “photo editor” or “Notion”' : 'Search tools'}" maxlength="120"
    autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-list">
  ${big ? html`<button class="button primary">Search</button>` : html`<kbd aria-hidden="true">/</kbd>`}
  <div class="suggestions" id="${id}-list" role="listbox" aria-label="Suggestions" hidden></div>
</form>`

export function page({ title, description, path, body, data = [], image, noindex = false, headerSearch = true, wide = false }) {
  const full = title === SITE.name ? `${SITE.name}: free, open-source software for everything` : `${title} | ${SITE.name}`
  const canonical = SITE.url + path
  const on = href => path === href || path.startsWith(href.replace(/ies$/, 'y').replace(/s$/, ''))
  return '<!doctype html>\n' + html`<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
${noindex && html`<meta name="robots" content="noindex">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE.url}${image ?? '/og.png'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f6f7f6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101314" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/fonts/hanken.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<script src="/theme.js"></script>
<script src="/app.js" type="module"></script>
${data.map(jsonLd)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-row">
    <a class="brand" href="/" aria-label="Fossick home">${nugget()}<span>Fossick</span></a>
    <nav class="nav" id="nav" aria-label="Main">
      ${NAV.map(([href, name]) => html`<a href="${href}" ${on(href) ? raw('aria-current="page"') : ''}>${name}</a>`)}
    </nav>
    ${headerSearch ? searchBox({ id: 'top-q' }) : html`<span class="grow"></span>`}
    <a class="icon-button saved-link" href="/saved" title="Saved tools"><span class="sr">Saved tools</span>${icon('bookmark')}<span class="count" data-saved-count hidden></span></a>
    <button class="icon-button js" type="button" data-theme-toggle aria-label="Switch between light and dark" title="Switch theme">${icon('sun')}${icon('moon')}</button>
    <button class="icon-button js menu-button" type="button" data-menu aria-expanded="false" aria-controls="nav" aria-label="Menu">${icon('menu')}${icon('close')}</button>
  </div>
</header>
<main id="main" class="${wide ? '' : 'wrap'}" tabindex="-1">
${body}
</main>
<footer class="bottom">
  <div class="wrap bottom-grid">
    <div>
      <a class="brand" href="/">${nugget(24)}<span>Fossick</span></a>
      <p>A free directory of free software. Nobody can pay to be listed or to rank higher.</p>
      ${checkedAt && html`<p class="muted">Project data last checked ${longDate(checkedAt)}.</p>`}
    </div>
    <nav aria-label="Find software"><h2>Find software</h2>
      <a href="/search">All tools</a><a href="/categories">Categories</a><a href="/alternatives">Alternatives</a><a href="/collections">Collections</a></nav>
    <nav aria-label="Discover"><h2>Discover</h2>
      <a href="/discover/trending-this-week">Trending</a><a href="/discover/most-popular">Most popular</a><a href="/discover/hidden-gems">Hidden gems</a><a href="/discover/recently-updated">Recently updated</a></nav>
    <nav aria-label="About Fossick"><h2>Fossick</h2>
      <a href="/about">How we choose</a><a href="/turned-away">Tools we turned away</a><a href="/suggest">Suggest a tool</a><a href="/about#privacy">Privacy</a>${SITE.repo && html`<a href="${SITE.repo}">Source code</a>`}</nav>
  </div>
</footer>
<div class="toast" role="status" aria-live="polite" data-toast></div>
</body>
</html>`
}

export const crumbs = items => html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([name, href]) =>
  html`<li>${href ? html`<a href="${href}">${name}</a>` : html`<span aria-current="page">${name}</span>`}</li>`)}</ol></nav>`

export const crumbData = items => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, ...(href && { item: SITE.url + href }) }))
})
