import type { Row } from './market.ts'

/**
 * What the player keeps changing on the price screen. The app picks the mods to search for; if somebody switches the same one on or off by hand
 * on two items of the same class, the app does it for them from then on. Switching it back by hand once is enough to make the app forget it.
 *
 * Only this is kept: the class, the numbers the trade site has for the mod, on or off. No item, no text, no values. It never starts a search.
 */
export interface Habit { on: boolean; /** On how many items in a row, up to AFTER. */ n: number }
export type Habits = Record<string, Habit>
/** So many items with the same change make a habit. */
export const AFTER = 2
/** More than anyone needs. The one that was changed the longest ago goes first. */
export const MOST = 400

/** The same mod on another item has the same key, whether it's Fractured, Desecrated or plain. */
export const habitKey = (cls: string, r: Pick<Row, 'id' | 'kind' | 'ids' | 'mark'>): string => `${cls}|${r.kind !== 'mod' ? r.id : `${r.mark && ['enchant', 'rune', 'implicit', 'skill'].includes(r.mark) ? `${r.mark}:` : ''}${[...new Set(r.ids.map((i) => i.replace(/^\w+\./, '')))].sort().join('+')}`}`
/** What the app has learned about this line: on, off, or nothing. */
export const habitOf = (h: Habits, key: string): boolean | null => { const x = Object.hasOwn(h, key) ? h[key]! : null; return x && x.n >= AFTER ? x.on : null }

/** One line the player switched by hand. base: what the app picks for it on its own. now: how the player left it. */
export interface Switched { key: string; base: boolean; now: boolean }
/**
 * The habits after one item. Always worked out from what was known before that item, so switching a line back and forth counts once.
 * again: the item was here before, so it can't count a second time. It can still make the app forget.
 */
export function learn(before: Habits, by: Switched[], again = false): Habits {
  const out = { ...before }
  for (const { key, base, now } of by) {
    const was = Object.hasOwn(out, key) ? out[key]! : null
    if (was && was.on === now) { if (!again && now !== base) { delete out[key]; out[key] = { on: now, n: Math.min(AFTER, was.n + 1) } } continue }
    delete out[key]
    if (now !== base && !again) out[key] = { on: now, n: 1 }
  }
  const all = Object.entries(out)
  return all.length > MOST ? Object.fromEntries(all.slice(-MOST)) : out
}

/** What was saved, without anything that doesn't belong there. */
export function readHabits(text: string | null): Habits {
  try {
    const x: unknown = JSON.parse(text ?? '{}')
    return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k, v]) => k.length < 200 && k.includes('|') && typeof v?.on === 'boolean' && Number.isInteger(v.n) && v.n > 0).slice(-MOST).map(([k, v]) => [k, { on: v.on, n: Math.min(AFTER, v.n) }])) : {}
  } catch { return {} }
}
