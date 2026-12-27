// Refreshes data/metrics.json and data/history.json from public sources.
// Needs the GitHub CLI (`gh`), signed in or with GH_TOKEN set. Preinstalled on GitHub Actions.
// A failed lookup keeps the previous value, so one bad run never wipes good data.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { LICENSES } from '../src/licenses.js'
import { readData, readTools, writeData } from '../src/load.js'

const run = promisify(execFile)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const today = new Date().toISOString().slice(0, 10)
const tools = readTools()
const metrics = readData('metrics.json', {})
const history = readData('history.json', {})
const problems = []

const isGitHub = t => t.repo.startsWith('https://github.com/')
const fullName = t => new URL(t.repo).pathname.slice(1)
const note = (slug, msg) => problems.push(`${slug}: ${msg}`)

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } })
      if (res.status === 404) return null
      if (res.ok) return await res.json()
    } catch { /* retried below */ }
    await sleep(1500 * (attempt + 1))
  }
  return undefined // unavailable, as opposed to null: not found
}

async function pool(items, size, fn) {
  const queue = [...items]
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await fn(queue.shift()) }))
}

const addStars = (slug, date, stars) => {
  const points = (history[slug] ?? []).filter(([d]) => d !== date)
  points.push([date, stars])
  history[slug] = points.sort((a, b) => a[0].localeCompare(b[0])).slice(-60)
}

// One search request covers several repositories. The query is limited to 256 characters.
async function github() {
  const batches = []
  let batch = [], length = 0
  for (const t of tools.filter(isGitHub)) {
    const term = `repo:${fullName(t)} `
    if (length + term.length > 250) { batches.push(batch); batch = []; length = 0 }
    batch.push(t); length += term.length
  }
  if (batch.length) batches.push(batch)

  await pool(batches, 3, async group => {
    const q = group.map(t => `repo:${fullName(t)}`).join(' ') + ' fork:true'
    let items
    for (let attempt = 0; attempt < 4 && !items; attempt++) {
      try {
        const { stdout } = await run('gh', ['api', '-X', 'GET', 'search/repositories', '-f', `q=${q}`, '-f', 'per_page=50'], { maxBuffer: 2e7 })
        items = JSON.parse(stdout).items
      } catch (e) {
        if (!/rate limit|403|429|50\d/i.test(e.stderr ?? '')) { note(group.map(t => t.slug).join(','), 'GitHub search failed: ' + e.stderr); return }
        await sleep(20000)
      }
    }
    if (!items) return note(group.map(t => t.slug).join(','), 'GitHub search unavailable')
    const found = new Map(items.map(r => [r.full_name.toLowerCase(), r]))
    for (const t of group) {
      const r = found.get(fullName(t).toLowerCase())
      if (!r) { note(t.slug, `repository not found or renamed: ${t.repo}`); (metrics[t.slug] ??= {}).missing = true; continue }
      const { missing, ...rest } = metrics[t.slug] ?? {}
      metrics[t.slug] = {
        ...rest, stars: r.stargazers_count, forks: r.forks_count, language: r.language, archived: r.archived,
        pushedAt: r.pushed_at.slice(0, 10), createdAt: r.created_at.slice(0, 10),
        detectedLicense: r.license?.spdx_id ?? null, checkedAt: today
      }
      addStars(t.slug, today, r.stargazers_count)
    }
  })
}

// ecosyste.ms supplies releases, and an earlier dated star count the first time a tool is seen.
async function ecosystems(t) {
  const { host } = new URL(t.repo)
  const base = `https://repos.ecosyste.ms/api/v1/hosts/${host === 'github.com' ? 'GitHub' : host}/repositories/${encodeURIComponent(fullName(t))}`
  const m = (metrics[t.slug] ??= {})
  const known = history[t.slug]?.length > 1
  const [repo, releases] = await Promise.all([isGitHub(t) && known ? null : getJson(base), getJson(base + '/releases?per_page=15')])
  if (repo && isGitHub(t) && repo.last_synced_at && repo.last_synced_at.slice(0, 10) < today && repo.stargazers_count > 0) {
    addStars(t.slug, repo.last_synced_at.slice(0, 10), repo.stargazers_count)
  }
  if (Array.isArray(releases)) {
    const latest = releases.filter(r => !r.draft && !r.prerelease && r.published_at && !/nightly|latest|alpha|beta|rc\d|canary/i.test(r.tag_name))
      .sort((a, b) => b.published_at.localeCompare(a.published_at))[0]
    if (latest) m.release = { tag: latest.tag_name, date: latest.published_at.slice(0, 10), url: latest.html_url }
  }
}

// Projects hosted on GitLab or Gitea/Forgejo instances. Their star counts are not comparable
// with GitHub's, so only activity and licence data are kept.
const FORGE_LICENSES = { 'agpl-3.0': 'AGPL-3.0', 'gpl-3.0': 'GPL-3.0', 'gpl-2.0': 'GPL-2.0', 'lgpl-2.1': 'LGPL-2.1', 'mpl-2.0': 'MPL-2.0', 'apache-2.0': 'Apache-2.0', mit: 'MIT' }

async function otherForge(t) {
  if (isGitHub(t)) return
  const { origin, host } = new URL(t.repo)
  const m = metrics[t.slug]
  if (/^(codeberg\.org|gitea\.)/.test(host)) {
    const r = await getJson(`${origin}/api/v1/repos/${fullName(t)}`)
    if (!r) return note(t.slug, `could not be checked at ${host}`)
    Object.assign(m, { archived: r.archived, pushedAt: r.updated_at.slice(0, 10), createdAt: r.created_at.slice(0, 10), checkedAt: today })
  } else {
    const r = await getJson(`${origin}/api/v4/projects/${encodeURIComponent(fullName(t))}?license=true`)
    if (!r) return note(t.slug, `could not be checked at ${host}`)
    Object.assign(m, {
      archived: r.archived ?? false, pushedAt: r.last_activity_at.slice(0, 10), createdAt: r.created_at.slice(0, 10),
      detectedLicense: FORGE_LICENSES[r.license?.key] ?? 'NOASSERTION', checkedAt: today
    })
  }
}

const sum = a => a.reduce((x, y) => x + y, 0)

async function flathub(t) {
  if (!t.flathub) return
  const [stats, app] = await Promise.all([
    getJson(`https://flathub.org/api/v2/stats/${t.flathub}`), getJson(`https://flathub.org/api/v2/appstream/${t.flathub}`)])
  if (app === null) note(t.slug, `not on Flathub: ${t.flathub}`)
  const m = metrics[t.slug]
  if (stats?.installs_per_day) {
    // The newest day is still being counted, so leave it out.
    const days = Object.keys(stats.installs_per_day).sort().slice(0, -1).map(d => stats.installs_per_day[d])
    m.flathub = { last30: sum(days.slice(-30)), monthlyBefore: Math.round(sum(days.slice(-90, -30)) / 2) }
  }
  const newest = app?.releases?.find(r => r.timestamp && r.type !== 'development')
  if (newest) {
    const date = new Date(newest.timestamp * 1000).toISOString().slice(0, 10)
    if (date > (m.release?.date ?? '') && date <= today) m.release = { tag: newest.version, date, url: `https://flathub.org/apps/${t.flathub}` }
  }
  if (app?.screenshots) {
    m.screenshots = app.screenshots.slice(0, 4).map(s => {
      const best = (s.sizes ?? []).filter(x => +x.width <= 1300).sort((a, b) => b.width - a.width)[0]
      return best && { src: best.src, width: +best.width, height: +best.height, caption: s.caption ?? '' }
    }).filter(Boolean)
  }
}

async function homebrew(t) {
  if (!t.brew) return
  const cask = t.brew.startsWith('cask:')
  const name = t.brew.replace('cask:', '')
  const d = await getJson(`https://formulae.brew.sh/api/${cask ? 'cask' : 'formula'}/${name}.json`)
  delete metrics[t.slug].brew
  if (d === null) return note(t.slug, `not in Homebrew: ${t.brew}`)
  if (!d?.analytics) return
  // Homebrew turned off many unsigned Mac apps in September 2026. Don't offer a command that fails.
  if (d.deprecated || d.disabled) return note(t.slug, 'Homebrew has retired this package')
  // For formulae, count only installs people asked for, not ones pulled in as dependencies.
  metrics[t.slug].brew = { last30: sum(Object.values((d.analytics.install_on_request ?? d.analytics.install)['30d'] ?? {})) }
}

await github()
await pool(tools, 8, async t => { await ecosystems(t); await otherForge(t); await Promise.all([flathub(t), homebrew(t)]) })

for (const slug of Object.keys(metrics)) if (!tools.some(t => t.slug === slug)) { delete metrics[slug]; delete history[slug] }

for (const t of tools) {
  const m = metrics[t.slug]
  const same = m.detectedLicense?.replace(/-(only|or-later)$/, '') === t.license
  if (m.detectedLicense && m.detectedLicense !== 'NOASSERTION' && !same && !t.licenseNote) note(t.slug, `licence is listed as ${t.license} but detected as ${m.detectedLicense}`)
  if (m.detectedLicense === 'NOASSERTION' && !t.licenseNote) note(t.slug, 'licence could not be detected and has no licenseNote')
  if (!LICENSES[t.license]) note(t.slug, `licence ${t.license} is not on the accepted list`)
  if (m.archived) note(t.slug, 'repository is archived')
  if (m.pushedAt && Date.now() - Date.parse(m.pushedAt) > 365 * 864e5) note(t.slug, `no commits since ${m.pushedAt}`)
}

const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
writeData('metrics.json', { ...sorted(metrics) })
writeData('history.json', sorted(history))
console.log(`Checked ${tools.length} tools.`)
if (problems.length) console.log(`\n${problems.length} to review:\n` + problems.sort().map(p => '- ' + p).join('\n'))
