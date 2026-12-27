// Anonymous bookmark counts for the "Most bookmarked" list. Needs a persistent disk.
// If the database can't be opened (for example on serverless hosts), counting is simply off.
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export async function openBookmarks(path) {
  if (!path) return null
  try {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(path)
    db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS bookmarks (slug TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (slug, who)) WITHOUT ROWID')
    const add = db.prepare('INSERT OR IGNORE INTO bookmarks VALUES (?, ?)')
    const remove = db.prepare('DELETE FROM bookmarks WHERE slug = ? AND who = ?')
    const top = db.prepare('SELECT slug, COUNT(*) AS count FROM bookmarks GROUP BY slug ORDER BY count DESC, slug LIMIT 200')
    // Hashing the visitor's random id together with the tool means rows can't be joined into a profile.
    const who = (slug, visitor) => createHash('sha256').update(`${visitor}:${slug}`).digest('base64url')
    return {
      set: (slug, visitor, on) => { (on ? add : remove).run(slug, who(slug, visitor)) },
      top: () => top.all()
    }
  } catch (e) {
    console.warn('Bookmark counting is off:', e.message)
    return null
  }
}
