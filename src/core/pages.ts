/** The pages about an item on the two sites people look things up on. They are only ever opened in the user's browser; the app itself asks them for nothing. */
import type { Lang } from './lang.ts'

export type Site = 'wiki' | 'db' | 'mods'
/**
 * name: the English name of a Unique, a base, a gem or an orb. PoE2DB writes its addresses without apostrophes and has the game's Turkish texts too.
 * mods: every mod a kind of item can get, with the odds; there the name is the one of that page (BaseDef.page). The pages of Waystones have no such list to jump to.
 */
export function pageOf(site: Site, name: string, terms: Lang): string {
  const part = (s: string) => encodeURIComponent(s.trim().replace(/\s+/g, '_'))
  if (site === 'mods') return `${pageOf('db', name, terms)}${/^Waystones_/.test(name) ? '' : '#ModifiersCalc'}`
  return site === 'wiki' ? `https://www.poe2wiki.net/wiki/${part(name)}` : `https://poe2db.tw/${terms === 'tr' ? 'tr' : 'us'}/${part(name.replace(/['’]/g, ''))}`
}
