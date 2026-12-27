// Downloads a logo and up to two previews for each tool and stores them in public/media,
// so visitors never load anything from a third party. Existing files are kept unless --all is given.
// Order of preference: Flathub icon and screenshots, then the project site's own icon and share image,
// then Simple Icons (CC0) for logos.
import fs from 'node:fs'
import sharp from 'sharp'
import * as simpleIcons from 'simple-icons'
import { readData, readTools, writeData } from '../src/load.js'

const all = process.argv.includes('--all')
const dir = new URL('../public/media/', import.meta.url)
fs.mkdirSync(dir, { recursive: true })
const media = readData('media.json', {})
const metrics = readData('metrics.json', {})
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; link-preview)' }

async function get(url, as) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: UA })
    return res.ok ? as === 'text' ? await res.text() : Buffer.from(await res.arrayBuffer()) : null
  } catch { return null }
}

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']?([^"'>\\s]+)`, 'i'))?.[1]?.replace(/&amp;/g, '&')

async function saveLogo(buffer, slug) {
  try {
    const image = sharp(buffer, { density: 300 })
    const { width, height } = await image.metadata()
    if (Math.min(width, height) < 40 || Math.max(width, height) / Math.min(width, height) > 1.5) return false
    // Logo tiles are white, so a white logo gets a dark backing of its own.
    const { channels } = await sharp(await image.clone().flatten({ background: '#fff' }).png().toBuffer()).stats()
    const logo = image.resize(112, 112, { fit: 'contain', background: '#0000' })
    if (channels.every(c => c.mean > 250 && c.stdev < 8)) logo.flatten({ background: '#15191b' })
    await logo.webp({ quality: 86 }).toFile(new URL(slug + '.webp', dir).pathname)
    return true
  } catch { return false }
}

async function saveShot(buffer, name) {
  try {
    const { width, height, size } = await sharp(buffer).resize({ width: 960, height: 760, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 66 }).toFile(new URL(name + '.webp', dir).pathname)
    return width >= 400 && size > 3000 && { file: name + '.webp', width, height }
  } catch { return false }
}

const plain = s => s.toLowerCase().replace(/ (community|studio|edition|browser)\b/g, '').replace(/[^a-z0-9]/g, '')
const brands = new Map(Object.values(simpleIcons).map(i => [plain(i.title), i]))

async function collect(t) {
  if (media[t.slug]?.logo && !all) return
  const entry = { logo: false, shots: [] }
  const app = t.flathub && JSON.parse(await get(`https://flathub.org/api/v2/appstream/${t.flathub}`, 'text') ?? 'null')
  const icon = app?.icon && await get(app.icon)
  if (icon) entry.logo = await saveLogo(icon, t.slug)

  for (const [i, s] of (metrics[t.slug]?.screenshots ?? []).slice(0, 2).entries()) {
    const buffer = await get(s.src)
    const shot = buffer && await saveShot(buffer, `${t.slug}-${i + 1}`)
    if (shot) entry.shots.push({ ...shot, caption: s.caption, from: 'Flathub' })
  }

  const github = new URL(t.website).host === 'github.com'
  if (!github && (!entry.logo || !entry.shots.length)) {
    const html = await get(t.website, 'text') ?? ''
    if (!entry.logo) {
      const links = (html.match(/<link\b[^>]*>/gi) ?? []).filter(l => /icon/i.test(attr(l, 'rel') ?? '') || /rel=["'][^"']*icon/i.test(l))
      const size = l => /apple-touch/i.test(l) ? 180 : /\.svg/i.test(l) ? 150 : parseInt(attr(l, 'sizes')) || 16
      const urls = links.sort((a, b) => size(b) - size(a)).map(l => attr(l, 'href')).filter(Boolean)
      for (const href of [...urls.slice(0, 4), '/apple-touch-icon.png', '/favicon.svg']) {
        const buffer = await get(new URL(href, t.website))
        if (buffer && await saveLogo(buffer, t.slug)) { entry.logo = true; break }
      }
    }
    if (!entry.shots.length) {
      const og = (html.match(/<meta\b[^>]*>/gi) ?? []).find(m => /(property|name)=["']?og:image["'\s>]/i.test(m))
      const src = og && og.match(/content\s*=\s*["']([^"']+)/i)?.[1]?.replace(/&amp;/g, '&')
      const buffer = src && await get(new URL(src, t.website))
      const shot = buffer && await saveShot(buffer, `${t.slug}-1`)
      // Square share images are nearly always just the logo again.
      if (shot && shot.width / shot.height > 1.3) entry.shots.push({ ...shot, caption: '', from: new URL(t.website).host.replace(/^www\./, '') })
    }
  }
  const brand = !entry.logo && brands.get(plain(t.name))
  if (brand) entry.logo = await saveLogo(Buffer.from(brand.svg.replace('<svg', `<svg width="112" height="112" fill="#${brand.hex}"`)), t.slug)
  media[t.slug] = entry
}

const queue = readTools()
await Promise.all(Array.from({ length: 16 }, async () => { while (queue.length) await collect(queue.shift()) }))
writeData('media.json', Object.fromEntries(Object.entries(media).sort(([a], [b]) => a.localeCompare(b))))
const list = Object.entries(media)
console.log(`Logos ${list.filter(([, m]) => m.logo).length}/${list.length}, previews ${list.filter(([, m]) => m.shots.length).length}`)
console.log('No logo:', list.filter(([, m]) => !m.logo).map(([s]) => s).join(' '))
