/** The pages about an item on the two sites people look things up on. They are only ever opened in the user's browser; the app itself asks them for nothing. */
import type { Lang } from './lang.ts'

export type Site = 'wiki' | 'db'
/** name: the English name of a Unique, a base, a gem or an orb. PoE2DB writes its addresses without apostrophes and has the game's Turkish texts too. */
export function pageOf(site: Site, name: string, terms: Lang): string {
  const part = (s: string) => encodeURIComponent(s.trim().replace(/\s+/g, '_'))
  return site === 'wiki' ? `https://www.poe2wiki.net/wiki/${part(name)}` : `https://poe2db.tw/${terms === 'tr' ? 'tr' : 'us'}/${part(name.replace(/['’]/g, ''))}`
}
