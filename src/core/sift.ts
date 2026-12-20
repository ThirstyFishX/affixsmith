import type { Rating } from './advice.ts'
import { normalPool, poolOf, slots, tiersOf } from './engine.ts'
import type { Listing } from './listings.ts'
import { DEFENCE, HITS, anyTotalIn, canSpare, chosenRows, headOf, rangeIn, valueIn, wants, type Edit, type Form, type Row } from './market.ts'
import type { Dataset, Item, ModDef } from './types.ts'
import { starsOf } from './value.ts'

/**
 * One search, many questions. The listings at hand also answer every narrower question: they come cheapest first, so whatever fits the new
 * filters and is cheaper than the last of them is already there. That costs no search. Only a wider question has to go to the site.
 */

/** One filter the way it was asked. hard: a listing without it doesn't come up; the others are counted, and some of them may be missing. */
export interface Want { id: string; label: string; hard: boolean; min?: number; max?: number }
/** A search as it was sent. need: how many of the counted filters a listing must have. */
export interface Ask { place: string; scope: Form['scope']; rarity: Form['rarity']; wants: Want[]; need: number }

/** Filters a listing can't be checked for: the site doesn't send the number. */
const blind = (r: Row): boolean => r.kind === 'base' && !r.path

export function askOf(rows: Row[], edits: Record<string, Edit>, f: Form): Ask {
  const list = chosenRows(rows, edits), n = list.filter((x) => !x.row.path).length
  return { place: JSON.stringify([f.league, f.corrupted, f.anyKind]), scope: f.scope, rarity: f.rarity, need: n - (f.loose && canSpare(list) ? 1 : 0), wants: list.map(({ row: r, edit }) => ({ id: r.id, label: r.label, hard: !!r.path, ...rangeIn(edit) })) }
}

const same = (a: Want, b: Want): boolean => a.id === b.id && a.label === b.label
/** Everything that passes a passes b too. */
const inside = (a: Want, b: Want): boolean => same(a, b) && (b.min === undefined || (a.min !== undefined && a.min >= b.min)) && (b.max === undefined || (a.max !== undefined && a.max <= b.max))

/**
 * Is every listing that fits `next` among those `sent` asked for? Then nothing has to be asked again. A listing with next.need of its
 * filters may have all the new or looser ones among them, so the rest must still be as many as `sent` wanted.
 */
export function covers(sent: Ask, next: Ask, rows: Row[]): boolean {
  if (sent.place !== next.place || (sent.scope === 'type' && next.scope !== 'type') || (sent.rarity !== 'any' && sent.rarity !== next.rarity)) return false
  if (next.wants.some((w) => blind(rows.find((r) => r.id === w.id)!) && !sent.wants.some((o) => inside(w, o) && inside(o, w)))) return false
  const soft = next.wants.filter((w) => !w.hard), kept = soft.filter((w) => sent.wants.some((o) => !o.hard && inside(w, o))).length
  return sent.wants.every((o) => !o.hard || next.wants.some((w) => w.hard && inside(w, o))) && next.need - (soft.length - kept) >= sent.need
}

/** What a listing doesn't have of the filters. low: it has the mod, with a worse value. */
export interface Lack { name: string; low: boolean }
/**
 * What the site has already made sure of isn't checked again, and what can't be told is never held against a listing. That includes the
 * case where more seems to be missing than the search allowed: then the site counts something in that the listing's lines don't show.
 */
export function lacksOf(l: Listing, item: Item, rows: Row[], now: Ask, sent: Ask): Lack[] {
  const asked = sent.wants.filter((w) => !w.hard), lost = asked.filter((w) => lackOf(l, item, rows, w)).length, sure = asked.length - sent.need < Math.max(1, lost), out: Lack[] = []
  if (now.scope === 'type' && sent.scope !== 'type' && l.base !== item.base) out.push({ name: item.base, low: false })
  if (now.rarity !== 'any' && sent.rarity !== now.rarity && l.rarity.toLowerCase() !== now.rarity) out.push({ name: now.rarity[0]!.toUpperCase() + now.rarity.slice(1), low: false })
  for (const w of now.wants) {
    const lack = sent.wants.some((o) => o.hard === w.hard && (w.hard || sure) && inside(o, w)) ? null : lackOf(l, item, rows, w)
    if (lack) out.push(lack)
  }
  return out
}
function lackOf(l: Listing, item: Item, rows: Row[], w: Want): Lack | null {
  const r = rows.find((x) => x.id === w.id)
  if (!r || blind(r)) return null
  const has = !r.path && l.mods.some((m) => wants(new Set(r.any), m)), v = valueIn(l, r), total = r.path ? null : anyTotalIn(item, r, l.mods)
  const fits = (n: number | null): boolean => n !== null && (w.min === undefined || n >= w.min - 1e-6) && (w.max === undefined || n <= w.max + 1e-6)
  if (fits(v) || fits(total)) return null
  if (v !== null || total !== null) return { name: headOf(r), low: true }
  // Can't be told: the listing came without its numbers, or the line is there and has none
  if (r.path ? !l.props.length || w.min === undefined : has) return null
  return { name: headOf(r), low: false }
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

/** About how many listings a common item class has, and how many should be left over for a search that wants everything. Both are rough. */
const MARKET = 20_000, ENOUGH = 10
/** The chance that a rolled Rare has this, at this tier or better. */
function chance(ds: Dataset, item: Item, r: Row, rows: Row[]): number {
  if (r.id === 'res') return r.value! <= 30 ? 0.5 : r.value! <= 60 ? 0.25 : r.value! <= 90 ? 0.08 : 0.02
  if (r.path) { const own = rows.filter((x) => x.mod?.def && (HITS.test(x.label) || DEFENCE.test(x.label))).map((x) => modChance(ds, item, x.mod!.def!)); return own.length ? Math.min(...own) : 0.3 }
  return r.mod?.def ? modChance(ds, item, r.mod.def) : 0.1
}
function modChance(ds: Dataset, item: Item, d: ModDef): number {
  const pool = normalPool(ds, item).map(([i, w]) => [ds.mods[i]!, w] as const).filter(([m]) => m.t === d.t), even = !pool.some(([, w]) => w > 0), weigh = (l: typeof pool) => l.reduce((s, [, w]) => s + (even ? 1 : w), 0)
  const better = pool.filter(([m]) => m === d || (m.l >= d.l && m.g.join() === d.g.join() && m.s.map((s) => s[0]).join() === d.s.map((s) => s[0]).join())), all = weigh(pool)
  return better.length && all ? 1 - (1 - weigh(better) / all) ** Math.max(1, slots(item, 'Rare').p.max) : 0.02 // not from the normal pool: rare
}
/** Are these filters so rarely together that a search for all of them would find next to nothing? Then one may be missing. */
export function rarely(ds: Dataset, item: Item, rows: Row[], edits: Record<string, Edit>): boolean {
  return MARKET * chosenRows(rows, edits).map((x) => x.row).filter((r) => !blind(r) && !(r.path && r.kind === 'base')).reduce((p, r) => p * chance(ds, item, r, rows), 1) < ENOUGH
}
