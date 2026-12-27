import fs from 'node:fs'

const DATA = new URL('../data/', import.meta.url)

export const readData = (name, fallback) => {
  const file = new URL(name, DATA)
  return fallback !== undefined && !fs.existsSync(file) ? fallback : JSON.parse(fs.readFileSync(file, 'utf8'))
}

// Write to a temp file first so an interrupted run never leaves half a file behind.
export const writeData = (name, value) => {
  const file = new URL(name, DATA)
  fs.writeFileSync(new URL(name + '.tmp', DATA), JSON.stringify(value, null, 1) + '\n')
  fs.renameSync(new URL(name + '.tmp', DATA), file)
}

export const readTools = () =>
  fs.readdirSync(new URL('tools/', DATA)).filter(f => f.endsWith('.json')).sort()
    .map(f => ({ slug: f.slice(0, -5), ...readData('tools/' + f) }))
