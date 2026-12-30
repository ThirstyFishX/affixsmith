import type { Rating } from './advice.ts'
import { normalPool, poolOf, slots, tiersOf } from './engine.ts'
import type { Listing } from './listings.ts'
import { DEFENCE, HITS, UNSEEN, anyTotalIn, chosenRows, inListing, marks, rangeIn, twinsOf, valueIn, wants, type Edit, type Form, type Mark, type Row } from './market.ts'
import { skillOf, type Told } from './skill.ts'
import type { Dataset, Item, ModDef } from './types.ts'
import { starsOf } from './value.ts'

/**
 * One search, many questions. The listings at hand also answer every narrower question: they come cheapest first, so whatever fits the new
 * filters and is cheaper than the last of them is already there. That costs no search. Only a wider question has to go to the site.
 */

/** One filter the way it was asked. whole: about the item itself, not one of its mods. */
export interface Want { id: string; label: string; whole: boolean; min?: number; max?: number }
/** A search as it was sent. Every listing it finds has all of `wants`. */
export interface Ask { place: string; scope: Form['scope']; rarity: Form['rarity']; /** What the items must not be. */ not: Mark[]; wants: Want[] }

/** Filters a listing can't be checked for: the site doesn't send the number. */
const blind = (r: Row): boolean => (r.path ? !inListing(r) : r.kind === 'base')

export const askOf = (rows: Row[], edits: Record<string, Edit>, f: Form): Ask => ({ place: JSON.stringify([f.league, f.corrupted, marks.filter((m) => f[m] === true), UNSEEN.filter((m) => f[m] === false), ...(f.more ? [Object.entries(f.more).sort()] : [])]), scope: f.scope, rarity: f.rarity, not: marks.filter((m) => f[m] === false && !UNSEEN.includes(m)), wants: chosenRows(rows, edits).map(({ row: r, edit }) => ({ id: r.id, label: r.label, whole: !!r.path, ...rangeIn(edit) })) })

/** Everything that passes a passes b too. */
const inside = (a: Want, b: Want): boolean => a.id === b.id && a.label === b.label && a.whole === b.whole && (b.min === undefined || (a.min !== undefined && a.min >= b.min)) && (b.max === undefined || (a.max !== undefined && a.max <= b.max))

/** Is every listing that fits `next` among those `sent` asked for? Then nothing has to be asked again. */
export function covers(sent: Ask, next: Ask, rows: Row[]): boolean {
  if (sent.place !== next.place || (sent.scope === 'type' && next.scope !== 'type') || (sent.rarity !== 'any' && sent.rarity !== next.rarity) || sent.not.some((m) => !next.not.includes(m))) return false
  if (next.wants.some((w) => blind(rows.find((r) => r.id === w.id)!) && !sent.wants.some((o) => inside(w, o) && inside(o, w)))) return false
  return sent.wants.every((o) => next.wants.some((w) => inside(w, o)))
}

/** Does a listing that was found with `sent` fit `now` too? What the site has already made sure of isn't checked again, and what can't be told is never held against a listing. */
export const passes = (l: Listing, item: Item, rows: Row[], now: Ask, sent: Ask): boolean => (now.scope !== 'type' || sent.scope === 'type' || l.base === item.base) && (now.rarity === 'any' || sent.rarity === now.rarity || l.rarity.toLowerCase() === now.rarity)
  && !now.not.some((m) => !sent.not.includes(m) && marked(l, m)) && now.wants.every((w) => sent.wants.some((o) => inside(o, w)) || has(l, item, rows, w))
/**
 * Has the skill of this listing as many support gem sockets as the player says theirs has? It isn't part of the search: the app only looks through the
 * listings at hand. A number that was worked out from the level says nothing about the real one, so it is never held against a listing.
 */
export const sameSockets = (l: Pick<Listing, 'mods'>, told: Told): boolean => l.mods.every((m) => { const n = m.kind === 'skill' && m.sockets?.sure ? told[skillOf(m.text)?.[1] ?? ''] : undefined; return n === undefined || m.sockets!.n === n })
const marked = (l: Listing, m: Mark): boolean => (m === 'fractured' || m === 'unrevealed' ? l.mods.some((x) => x.kind === m) : l.flags.includes(m === 'mirrored' ? 'Mirrored' : 'Sanctified'))
function has(l: Listing, item: Item, rows: Row[], w: Want): boolean {
  const r = rows.find((x) => x.id === w.id)
  if (!r || blind(r)) return true
  const v = valueIn(l, r), total = r.path ? null : anyTotalIn(item, r, l.mods), fits = (n: number | null): boolean => n !== null && (w.min === undefined || n >= w.min - 1e-6) && (w.max === undefined || n <= w.max + 1e-6)
  if (fits(v) || fits(total)) return true
  // Can't be told: the listing came without its numbers, or the line is there and has none
  return v === null && total === null && (r.path ? !l.props.length || w.min === undefined : l.mods.some((m) => wants(new Set(r.any), m)))
}

/** How much a mod adds to the price, to choose which ones to search for: 2 and up is good here, 1 weak, 0 not worth a filter. Within that, the most wanted and the best tiers first. */
export function ranking(ds: Dataset, item: Item, rating: Rating | null): (r: Row) => number {
  const special = new Set([...poolOf(ds, item).desecrated, ...poolOf(ds, item).bloodmark].map((i) => ds.mods[i]!)), tiers = tiersOf(ds, item), body = /Body Armour|Shield|Targe|Buckler|Focus/.test(item.baseDef!.k)
  return (r) => {
    const d = r.mod?.def, j = rating?.mods.find((x) => x.mod === r.mod), tier = d && tiers.get(d)?.tier
    if (j && j.verdict !== 'filler' && d && d.x.includes('\n') && j.worth.stars >= 2 && starsOf(item.baseDef!.k, r.label) < 2 && d.x.split('\n').some((l) => starsOf(item.baseDef!.k, l) >= 2)) return 0
    const base = j?.verdict === 'good' ? 2 : j?.verdict === 'low' ? 1 : j?.verdict === 'filler' ? 0 : d && (special.has(d) || (tier ?? 9) <= 2) ? 2 : 1
    // Armour and the like sell a chest or a shield; on boots and gloves everything else comes first
    return base && base + (j?.worth.stars === 3 ? 0.5 : 0) + 0.3 / (tier ?? 2) - (DEFENCE.test(r.label) && !body ? 0.2 : 0)
  }
}

/**
 * About how many listings a common item class has, and how many should be left over for a search that wants everything. Both are rough. The first
 * one is on the high side: the chances below are those of any rolled item, but people list the ones with several good mods, so on the site these are
 * together far more often than by chance. With 20,000 an everyday ring with four good mods was searched with two of them.
 */
const MARKET = 200_000, ENOUGH = 10
/** The chance that a rolled Rare has this, at this tier or better. */
function chance(ds: Dataset, item: Item, r: Row, rows: Row[]): number {
  if (r.id === 'res') return r.value! <= 30 ? 0.5 : r.value! <= 60 ? 0.25 : r.value! <= 90 ? 0.08 : 0.02
  if (r.parts?.length) return Math.min(...r.parts.map((m) => (m.def ? modChance(ds, item, m.def) : 0.1)))
  if (r.path) { const own = rows.filter((x) => x.mod?.def && (HITS.test(x.label) || DEFENCE.test(x.label))).map((x) => modChance(ds, item, x.mod!.def!)); return own.length ? Math.min(...own) : 0.3 }
  return r.mod?.def ? modChance(ds, item, r.mod.def) : 0.1
}
function modChance(ds: Dataset, item: Item, d: ModDef): number {
  const pool = normalPool(ds, item).map(([i, w]) => [ds.mods[i]!, w] as const).filter(([m]) => m.t === d.t), even = !pool.some(([, w]) => w > 0), weigh = (l: typeof pool) => l.reduce((s, [, w]) => s + (even ? 1 : w), 0)
  const better = pool.filter(([m]) => m === d || (m.l >= d.l && m.g.join() === d.g.join() && m.s.map((s) => s[0]).join() === d.s.map((s) => s[0]).join())), all = weigh(pool)
  return better.length && all ? 1 - (1 - weigh(better) / all) ** Math.max(1, slots(item, 'Rare').p.max) : 0.02 // not from the normal pool: rare
}
/** Are these filters so rarely together that a search for all of them would find next to nothing? */
export function rarely(ds: Dataset, item: Item, rows: Row[], edits: Record<string, Edit>): boolean {
  return MARKET * chosenRows(rows, edits).map((x) => x.row).filter((r) => !blind(r) && !(r.path && r.kind === 'base')).reduce((p, r) => p * chance(ds, item, r, rows), 1) < ENOUGH
}
/** The filter that adds the least to the price, and may go when all of them together find nothing. The DPS and the defences stay, and so do the last two. */
export function weakest(rows: Row[], edits: Record<string, Edit>, worth: (r: Row) => number): Row | null {
  const all = chosenRows(rows, edits).map((x) => x.row), free = all.filter((r) => !r.path), of = (r: Row) => { const parts = rows.filter((x) => x.mod && r.parts?.includes(x.mod)).map(worth); return parts.length ? Math.max(...parts) + 0.25 * (parts.filter((w) => w >= 2).length - 1) : worth(r) }
  return all.length > 2 && free.length ? free.reduce((a, b) => (of(b) <= of(a) ? b : a)) : null
}
/** Asks for as many mods as are still found together, the best ones. A search for all of them would come back empty, and cost one for nothing. */
export function findable(ds: Dataset, item: Item, rows: Row[], edits: Record<string, Edit>, worth: (r: Row) => number): Record<string, Edit> {
  let e = edits
  for (let w = weakest(rows, e, worth); w && rarely(ds, item, rows, e); w = weakest(rows, e, worth)) e = off(rows, e, w)
  return e
}
/** Without this filter. Two mods with the same line are one filter, so both go. */
export const off = (rows: Row[], edits: Record<string, Edit>, r: Row): Record<string, Edit> => { const own = rows.find((x) => x.id === r.id); return { ...edits, ...Object.fromEntries((own ? twinsOf(rows, own) : []).map((x) => [x.id, { ...edits[x.id]!, on: false }])) } }
